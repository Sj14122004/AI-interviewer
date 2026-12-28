import axios from "axios";
import { judgeCodeAnswer, plantBug } from "./claude";
import { prisma } from "./db";
import type { CodeRound, Interview } from "./generated/prisma/client";
import { log } from "./logger";

export const CODE_STAGE = "Broken code";

const CODE_FILE = /\.(jsx?|tsx?|mjs|py|java|kt|go|rb|php|cs|cpp|cc|c|rs|swift|dart)$/i;
const SKIP_PATH =
  /(^|\/)(node_modules|vendor|dist|build|out|generated|migrations|public|static|assets|coverage|config|__pycache__|\.[^/]+)\/|(\.min\.|\.d\.ts$|\.(test|spec|config|stories)\.|(^|\/)(tests?|__tests__)\/|setup\.py$)/i;
// Files with keys or passwords in them are never shown or sent anywhere.
const SECRET =
  /-----BEGIN|AKIA[0-9A-Z]{16}|gh[pousr]_\w{20}|sk-[\w-]{20}|(secret|password|api_?key|token)["']?\s*[:=]\s*["'][^"']{8,}["']/i;

const MIN_LINES = 12;
const MAX_LINES = 45;

export type SourceFile = { repo: string; path: string; url: string; lines: string[] };
export type BugPlan = {
  file: number;
  startLine: number;
  endLine: number;
  bugLine: number;
  originalLine: string;
  brokenLine: string;
};

type TreeEntry = { path: string; type: string; size?: number };

// The most interesting files first: real source code, not too short or long.
export function pickFiles(tree: TreeEntry[], used: Set<string>, limit = 2) {
  return tree
    .filter(
      (entry) =>
        entry.type === "blob" &&
        CODE_FILE.test(entry.path) &&
        !SKIP_PATH.test(entry.path) &&
        !used.has(entry.path) &&
        (entry.size ?? 0) >= 500 &&
        (entry.size ?? 0) <= 20000
    )
    .sort((a, b) => Math.abs(a.size! - 4000) - Math.abs(b.size! - 4000))
    .slice(0, limit);
}

// Puts the bug into a copy of the code. Returns null when the plan doesn't
// match the real file, so a made-up line can never reach the candidate.
export function applyBug(files: SourceFile[], plan: BugPlan) {
  const file = files[plan.file - 1];
  if (!file) return null;

  const size = plan.endLine - plan.startLine + 1;
  const original = file.lines[plan.bugLine - 1];

  if (
    original === undefined ||
    plan.startLine < 1 ||
    plan.endLine > file.lines.length ||
    size < MIN_LINES ||
    size > MAX_LINES ||
    plan.bugLine < plan.startLine ||
    plan.bugLine > plan.endLine ||
    original.trim() !== plan.originalLine.trim() ||
    /[\r\n]/.test(plan.brokenLine) ||
    plan.brokenLine.trim() === original.trim() ||
    !plan.brokenLine.trim()
  ) {
    return null;
  }

  // Keep the file's own indentation, so the changed line doesn't stand out.
  const indent = original.match(/^\s*/)![0];
  const brokenLine = indent + plan.brokenLine.trim();
  const lines = file.lines.slice(plan.startLine - 1, plan.endLine);
  lines[plan.bugLine - plan.startLine] = brokenLine;

  return { file, lines, originalLine: original, brokenLine };
}

const github = axios.create({
  timeout: 15000,
  headers: process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {},
});

async function readRepo(owner: string, repo: string, used: Set<string>) {
  const base = `https://api.github.com/repos/${owner}/${encodeURIComponent(repo)}`;
  const { data } = await github.get(`${base}/git/trees/HEAD?recursive=1`);
  const files: SourceFile[] = [];

  for (const entry of pickFiles(data.tree, used)) {
    const path = entry.path.split("/").map(encodeURIComponent).join("/");
    const { data: text } = await github.get<string>(`${base}/contents/${path}?ref=${data.sha}`, {
      headers: { Accept: "application/vnd.github.raw+json" },
      responseType: "text",
      transformResponse: (body) => body,
    });

    const lines = text.split(/\r?\n/).map((line) => line.replace(/\t/g, "  "));
    const readable = lines.every((line) => line.length <= 200);
    if (lines.length < MIN_LINES || !readable || SECRET.test(text)) continue;

    files.push({
      repo,
      path: entry.path,
      url: `https://github.com/${owner}/${repo}/blob/${data.sha}/${path}`,
      lines: lines.slice(0, 300),
    });
  }

  return files;
}

async function build(interview: Interview): Promise<CodeRound | null> {
  const profile = interview.githubMetadata as any;
  const repos: string[] = (profile?.projects ?? [])
    .filter((project: any) => project.language)
    .map((project: any) => project.name);

  // A file is used once per person, so every round is new.
  const earlier = await prisma.codeRound.findMany({
    where: { interview: { userId: interview.userId } },
    select: { repo: true, path: true },
  });

  const files: SourceFile[] = [];
  for (const repo of repos.slice(0, 6)) {
    const used = new Set(earlier.filter((round) => round.repo === repo).map((round) => round.path));
    try {
      files.push(...(await readRepo(profile.username, repo, used)));
    } catch (error) {
      log.warn("could not read a repository for the code round", { error });
    }
    if (files.length >= 4) break;
  }

  for (let attempt = 0; files.length > 0 && attempt < 2; attempt++) {
    const plan = await plantBug(files);
    const planted = applyBug(files, plan);

    if (planted) {
      return prisma.codeRound.create({
        data: {
          interviewId: interview.id,
          repo: planted.file.repo,
          path: planted.file.path,
          url: planted.file.url,
          startLine: plan.startLine,
          lines: planted.lines,
          bugLine: plan.bugLine,
          originalLine: planted.originalLine,
          brokenLine: planted.brokenLine,
          explanation: plan.explanation,
          hint: plan.hint,
        },
      });
    }
    log.info("planted bug did not match the file, trying again");
  }

  return null;
}

const building = new Map<string, Promise<CodeRound | null>>();

// Called when the interview starts, so the code is ready when its turn comes.
// Gives null when there is no suitable code, and normal GitHub questions follow.
export async function prepareCodeRound(interview: Interview) {
  const saved = await prisma.codeRound.findUnique({ where: { interviewId: interview.id } });
  if (saved) return saved;

  let work = building.get(interview.id);
  if (!work) {
    work = build(interview).catch(async (error) => {
      // Another copy of the server saved this interview's round first.
      if (error?.code === "P2002") {
        return prisma.codeRound.findUnique({ where: { interviewId: interview.id } });
      }
      log.error("code round could not be prepared", { error });
      return null;
    });
    building.set(interview.id, work);
  }
  return work;
}

export const forgetCodeRound = (interviewId: string) => building.delete(interviewId);

// What the candidate sees during the round. The answer stays on the server.
export function codeForCandidate(round: CodeRound) {
  return {
    repo: round.repo,
    path: round.path,
    startLine: round.startLine,
    lines: round.lines as string[],
  };
}

export async function openCodeRound(round: CodeRound) {
  await prisma.codeRound.update({ where: { id: round.id }, data: { shownAt: new Date() } });
  const file = round.path.split("/").pop();
  return `Now the Broken Code Round. On your screen is part of ${file}, from your ${round.repo} repository. I changed one line in this copy, and now it has a bug. Take your time and read it. Then tell me which line is wrong, why it breaks, and how you would fix it.`;
}

// Judges a spoken answer, saves the result and gives the interviewer's reply.
export async function answerCodeRound(
  round: CodeRound,
  answer: string,
  selectedLine: number | null,
  attempt: 1 | 2
) {
  if (round.foundBug) return "";

  const verdict = await judgeCodeAnswer(round, answer, selectedLine, attempt);

  await prisma.codeRound.update({
    where: { id: round.id },
    data: {
      attempts: attempt,
      foundBug: verdict.foundBug,
      fixedBug: verdict.foundBug && verdict.gaveFix,
      verdict: verdict.assessment,
      seconds:
        verdict.foundBug && round.shownAt
          ? Math.round((Date.now() - round.shownAt.getTime()) / 1000)
          : null,
    },
  });

  return verdict.reply;
}

// Added to the conversation when the interview is scored.
export function describeCodeRound(round: CodeRound) {
  const result = round.foundBug
    ? `The candidate found the bug on attempt ${round.attempts} and ${round.fixedBug ? "gave a correct fix" : "did not give a correct fix"}.`
    : "The candidate did not find the bug.";

  return `<broken_code_round>
The interviewer planted a bug in the candidate's own file ${round.path}.
Correct line: ${round.originalLine.trim()}
Broken line: ${round.brokenLine.trim()}
${result}
${round.verdict ?? ""}
</broken_code_round>`;
}
