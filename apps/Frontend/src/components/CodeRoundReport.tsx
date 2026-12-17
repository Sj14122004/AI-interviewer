import CodePanel from "./CodePanel";

export type CodeRoundData = {
  repo: string;
  path: string;
  url: string;
  startLine: number;
  lines: string[];
  bugLine: number;
  originalLine: string;
  brokenLine: string;
  explanation: string;
  attempts: number;
  foundBug: boolean;
  fixedBug: boolean;
  seconds: number | null;
  verdict: string | null;
};

function result({ foundBug, fixedBug, attempts, seconds }: CodeRoundData) {
  if (attempts === 0) return "The interview ended before you answered";
  if (!foundBug) return "You didn't find the bug this time";

  const time = seconds ? ` in ${Math.floor(seconds / 60)} min ${seconds % 60} sec` : "";
  return `You found ${fixedBug ? "and fixed " : ""}the bug${time}${attempts > 1 ? ", after a hint" : ""}`;
}

export default function CodeRoundReport({ round }: { round: CodeRoundData }) {
  return (
    <section className="card code-report">
      <h2>Broken Code Round</h2>
      <p className={`code-result ${round.foundBug ? "code-found" : ""}`}>{result(round)}</p>
      {round.verdict && <p className="prose">{round.verdict}</p>}
      <CodePanel code={round} bugLine={round.bugLine} />
      <dl>
        <dt>Line {round.bugLine} with the bug</dt>
        <dd><code>{round.brokenLine.trim()}</code></dd>
        <dt>Your original line</dt>
        <dd><code>{round.originalLine.trim()}</code></dd>
      </dl>
      <p className="prose">{round.explanation}</p>
      <a href={round.url} target="_blank" rel="noreferrer">See the original file on GitHub</a>
    </section>
  );
}
