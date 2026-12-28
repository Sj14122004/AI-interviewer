import express from "express";
import cors from "cors";
import multer from "multer";
import compression from "compression";
import zlib from "zlib";
import "dotenv/config";
import { prisma } from "./db"; 
import { getGithubData } from "./github"; // adjust if your file name is different
import { readPdf } from "./pdfReader";    // adjust if your file name is different
import { transcribeAudio, wakeWhisper } from "./whisper";
import {
  hasClaudeKey,
  generateInterviewAnalytics,
  generateInterviewQuestion,
} from "./claude";
import type { InterviewContext } from "./memoryInterview"; // Imports interview context type
import { MessageType } from "./generated/prisma/client";
import { advanceStage, FINAL_STAGE } from "./interviewStage";
import {
  answerCodeRound,
  CODE_STAGE,
  codeForCandidate,
  describeCodeRound,
  forgetCodeRound,
  openCodeRound,
  prepareCodeRound,
} from "./codeRound";
import { classifyAnswer } from "./answerIntent";
import { isOpening, loadPastInterviews } from "./questionMemory";
import { generateSpeech, wakeKokoro } from "./kokoro";
import { extractCandidateName } from "./resumeParser";
import {
  AuthError,
  clearSessionCookie,
  loginUser,
  registerUser,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  signedIn,
  verifyEmail,
} from "./auth/auth";
import { authenticate } from "./auth/middleware";
import { corsOptions, LockedError, rateLimit, sameOriginOnly, securityHeaders } from "./security";
import { body, MEDIA_NAME, schemas } from "./validation";
import { log } from "./logger";
import { ServiceDownError } from "./breaker";
import { idempotent } from "./idempotency";
import { accessLog, live, markShuttingDown, metrics, ready, requestId } from "./observability";
import { captureClientError, flushErrors, startErrorTracking } from "./errorTracking";
import { startJobs, stopJobs } from "./jobs";
import { redisClient } from "./cache";
import fs from "fs/promises";
import {
  connectGoogle,
  PasswordNeededError,
  signInWithGoogle,
  verifyGoogleCredential,
} from "./auth/google";
import type { AuthRequest } from "./auth/middleware";
import crypto from "crypto";
const MEDIA_PART_SIZE = 3 * 1024 * 1024;
import { deleteReview, getReview, listReviews, ReviewError, saveReview } from "./reviews";
import { getMedia, getMediaVersion, saveMedia } from "./media";
import { generateEmbedding } from "./Embedding";
import { retrieveRelevantChunks } from "./Retrieval";
const app = express();

// Behind a proxy (TRUST_PROXY=vercel on Vercel, or the number of proxies
// elsewhere), req.ip is the visitor's address
// and req.secure is true for https. Without one, nothing is trusted.
app.set(
  "trust proxy",
  process.env.TRUST_PROXY === "vercel" ? true : Number(process.env.TRUST_PROXY) || false
);
app.disable("x-powered-by");
app.use(requestId);
app.use(accessLog);

// Hosts often only allow writing to the temporary folder.
const UPLOAD_DIR = process.env.UPLOAD_DIR || "uploads/";
const MB = 1024 * 1024;

class UploadError extends Error {}

const resumeUpload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 5 * MB, files: 1, fields: 10 },
  fileFilter: (req, file, done) =>
    file.mimetype === "application/pdf"
      ? done(null, true)
      : done(new UploadError("Upload your resume as a PDF.")),
});

const audioUpload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 15 * MB, files: 1, fields: 10 },
  fileFilter: (req, file, done) =>
    /^(audio\/|video\/webm|video\/mp4|video\/ogg)/.test(file.mimetype)
      ? done(null, true)
      : done(new UploadError("That recording isn't an audio file.")),
});

// Uploaded files are only needed while the request runs.
function removeUploadWhenDone(req: express.Request, res: express.Response, next: express.NextFunction) {
  res.on("close", () => {
    if (req.file?.path) fs.rm(req.file.path, { force: true }).catch(() => {});
  });
  next();
}

// A file named .pdf must also start like one.
async function realPdfOnly(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!req.file) return next();
  const handle = await fs.open(req.file.path, "r");
  try {
    const start = Buffer.alloc(5);
    await handle.read(start, 0, 5, 0);
    if (start.toString("latin1") !== "%PDF-") {
      return res.status(400).json({ success: false, message: "Upload your resume as a PDF." });
    }
  } finally {
    await handle.close();
  }
  next();
}


function splitTextIntoChunks(text: string, chunkSize = 800) {
  const words = text.split(/\s+/);
  const chunks: string[] = [];

  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(" "));
  }

  return chunks.filter((chunk) => chunk.trim().length > 0);
}


// Short summary of the stored GitHub profile for the interviewer.
function describeGithub(metadata: any) {
  if (!metadata) return "";

  const projects = (metadata.projects ?? []).map(
    (project: any) =>
      `- ${project.name} (${project.language ?? "unknown language"}): ${
        project.description ?? "no description"
      }`
  );

  return [
    `Languages: ${(metadata.languages ?? []).join(", ") || "unknown"}`,
    "Repositories:",
    ...projects,
  ].join("\n");
}

// Brotli for browsers that accept it, gzip for the rest. Audio and video are
// already compressed, so they are sent as they are.
app.use(
  compression({
    threshold: 1024,
    brotli: { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } },
    filter: (req, res) =>
      !/^(audio|video|image)\//.test(String(res.getHeader("Content-Type") ?? "")) &&
      compression.filter(req, res),
  })
);
app.use(securityHeaders);
app.use(cors(corsOptions));
app.use(express.json({ limit: "100kb" }));
app.use(sameOriginOnly);
// Generous for people, low enough to slow down scripts.
app.use("/api", rateLimit({ name: "api", max: 300, seconds: 60 }));

// Health checks for the host and uptime monitors, and latency figures.
app.get("/api/v1/health", live);
app.get("/api/v1/health/ready", ready);
app.get("/api/v1/metrics", metrics);

// Errors from visitors' browsers, so problems on the website are seen too.
const clientErrorLimit = rateLimit({ name: "client-errors", max: 20, seconds: 60 });
app.post("/api/v1/client-errors", clientErrorLimit, body(schemas.clientError), (req, res) => {
  const { detail, page } = req.body;
  log.warn("browser error", { page, error: detail });
  captureClientError(detail, page);
  return res.status(204).end();
});

// Sign-in forms: few per minute from one address.
const authLimit = rateLimit({ name: "auth", max: 10, seconds: 60 });
// Routes that call paid or slow services, counted per account.
const voiceLimit = rateLimit({ name: "voice", max: 40, seconds: 60, by: "user" });
const setupLimit = rateLimit({ name: "setup", max: 10, seconds: 10 * 60, by: "user" });

app.post(
  "/api/v1/pre-interview",
  authenticate,
  idempotent,
  setupLimit,
  removeUploadWhenDone,
  resumeUpload.single("resume"),
  realPdfOnly,
  body(schemas.preInterview),
  async (req: AuthRequest, res) => {
    try {
      
      if (!req.userId) {
          return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

const userId = req.userId;
      const data = req.body as { github: string };
      let resumeText = "";
let candidateName = "";

if (req.file) {

    resumeText = await readPdf(req.file.path);


  
    candidateName =
      extractCandidateName(resumeText);
   
}

    const githubData = await getGithubData(data.github);

// Create Resume
const resumeHash = crypto
  .createHash("sha256")
  .update(resumeText)
  .digest("hex");

let resume = await prisma.resume.findUnique({
  where: {
    userId_hash: {
      userId,
      hash: resumeHash,
    },
  },
});

if (!resume) {
  // Embeddings are made first, then the resume and its chunks are saved in
  // one write, so a failure never leaves a resume without its chunks.
  const chunks = splitTextIntoChunks(resumeText);
  const chunkData = [];
  for (let index = 0; index < chunks.length; index++) {
    chunkData.push({
      content: chunks[index]!,
      chunkIndex: index,
      embedding: (await generateEmbedding(chunks[index]!)) as any,
    });
  }

  try {
    resume = await prisma.resume.create({
      data: {
        userId,
        fileName: req.file?.originalname?.slice(0, 200) ?? "resume.pdf",
        text: resumeText,
        hash: resumeHash,
        chunks: { create: chunkData },
      },
    });
  } catch (error) {
    // The same resume was saved by a request running at the same time.
    if ((error as any)?.code !== "P2002") throw error;
    resume = await prisma.resume.findUniqueOrThrow({
      where: { userId_hash: { userId, hash: resumeHash } },
    });
  }
}

// Save chunks


// Create Interview
const interview = await prisma.interview.create({
  data: {
    candidateName,
    githubMetadata: githubData,
    resumeText,
    status: "Pre",
    userId,
    resumeId: resume.id,
  },
});
        

      
      return res.json({
        success: true,
        
        id: interview.id,
        githubData,
        resumeText,
      });
    } catch (error) {
  if ((error as any)?.response?.status === 404) {
    return res.status(400).json({
      success: false,
      message: "We couldn't find that GitHub profile. Check the username.",
    });
  }
  if (error instanceof ServiceDownError) {
    return res.status(503).json({ success: false, message: error.message });
  }
  log.error("interview setup failed", { error });

  return res.status(500).json({
    success: false,
    message: "Setting up the interview didn't work. Try again.",
  });
}
  }
);
app.post(
  "/api/v1/transcribe",
  authenticate,
  voiceLimit,
  removeUploadWhenDone,
  audioUpload.single("audio"),
  body(schemas.transcribe),
  async (req: AuthRequest, res) => {
    try {
      // 1. Check audio file
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Audio file is required",
        });
      }

      // 2. Check interview ID
      const interviewId = req.body.interviewId;

      if (!interviewId) {
        return res.status(400).json({
          success: false,
          message: "Interview ID is required",
        });
      }

      // 3. Find interview
      const interview = await prisma.interview.findFirst({
        where: {
          id: interviewId,
          userId: req.userId,
        },
      });

      if (!interview) {
        return res.status(404).json({
          success: false,
          message: "Interview not found",
        });
      }

      // 4. Check if interview is still active
      if (!interview.isActive) {
        return res.status(200).json({
          success: false,
          stopped: true,
          message: "Interview has been stopped.",
        });
      }

      // 5. Transcribe audio
      const transcript = await transcribeAudio(req.file.path);
      const stage = interview.stage ?? "Introduction";
      const previousQuestion = interview.previousQuestion ?? "";

      // The code stays on screen for as long as its round lasts.
      const codeRound = stage === CODE_STAGE ? await prepareCodeRound(interview) : null;
      const code = codeRound ? codeForCandidate(codeRound) : undefined;

      // 6. The interview is already over
      if (stage === FINAL_STAGE) {
        return res.json({
          success: true,
          transcript,
          question: previousQuestion,
          stage,
          finished: true,
        });
      }

      // 7. Repeat requests and unclear audio keep the same question
      const intent = classifyAnswer(transcript.text);

      if (intent === "repeat" || intent === "unclear") {
        return res.json({
          success: true,
          transcript,
          question:
            intent === "repeat"
              ? previousQuestion
              : `Sorry, I didn't get that. Could you say it again? ${previousQuestion}`,
          stage,
          code,
          repeated: true,
        });
      }

      // 8. Work out the next stage and question
      let nextStage = "Introduction";
      let questionCount = 0;
      let nextCode: typeof code;
      let question =
        "Could you please introduce yourself and tell me a little about your background and experience as a Full Stack Developer?";

      const nextQuestion = async (questionStage: string) => {
        const messages = await prisma.message.findMany({
          where: {
            interviewId,
          },
          orderBy: {
            createdAt: "asc",
          },
        });

        const { pastQuestions, weakAreas } = await loadPastInterviews(
          interview.userId,
          interviewId
        );

        let relevantResumeText = interview.resumeText;

        if (interview.resumeId) {
          const relevantChunks = await retrieveRelevantChunks(
            interview.resumeId,
            transcript.text,
            3
          );

          relevantResumeText = relevantChunks
            .map((chunk) => chunk.content)
            .join("\n\n");
        }

        const context: InterviewContext = {
          candidateName: interview.candidateName ?? "",
          role: "Full Stack Developer",
          experience: "Fresher",
          stage: questionStage,
          previousAnswer: transcript.text,
          history: [
            ...messages.map((msg) => `${msg.type}: ${msg.message}`),
            `User: ${transcript.text}`,
          ],
          resumeText: relevantResumeText,
          github: describeGithub(interview.githubMetadata),
          askedQuestions: messages
            .filter((msg) => msg.type === MessageType.Assistant)
            .map((msg) => msg.message)
            .filter((message) => !isOpening(message)),
          pastQuestions,
          weakAreas,
        };

        return generateInterviewQuestion(context);
      };

      if (!previousQuestion.includes("How are you doing today?")) {
        // A skipped question counts too, so the interview always moves on.
        ({ stage: nextStage, count: questionCount } = advanceStage(
          stage,
          interview.stageQuestionCount
        ));

        const selectedLine: number | null = req.body.line ?? null;

        if (nextStage === CODE_STAGE && stage !== CODE_STAGE) {
          const round = await prepareCodeRound(interview);
          nextCode = round ? codeForCandidate(round) : undefined;
          // With no suitable code, this stage is two questions about GitHub.
          question = round ? await openCodeRound(round) : await nextQuestion("GitHub");
        } else if (nextStage === CODE_STAGE && codeRound) {
          nextCode = code;
          question = await answerCodeRound(codeRound, transcript.text, selectedLine, 1);
        } else {
          // The second answer is judged while the next question is written.
          [question] = await Promise.all([
            nextQuestion(nextStage === CODE_STAGE ? "GitHub" : nextStage),
            codeRound && answerCodeRound(codeRound, transcript.text, selectedLine, 2),
          ]);
        }
      }

      // 9–10. Update the interview and save the conversation together, so a
      // failure can't keep the new stage without its question, or the reverse.
      // Separate timestamps keep the answer before the next question.
      const now = Date.now();

      await prisma.$transaction([
      prisma.interview.update({
        where: {
          id: interviewId,
        },

        data: {
          previousQuestion: question,
          previousAnswer: transcript.text,
          stage: nextStage,
          stageQuestionCount: questionCount,
        },
      }),

      prisma.message.createMany({
        data: [
          {
            message: transcript.text,
            type: MessageType.User,
            interviewId,
            createdAt: new Date(now),
          },
          {
            message: question,
            type: MessageType.Assistant,
            interviewId,
            createdAt: new Date(now + 1),
          },
        ],
      }),
      ]);

      // 11. Send response
      return res.json({
        success: true,
        transcript,
        question,
        stage: nextStage,
        code: nextCode,
        finished: nextStage === FINAL_STAGE,
      });

    } catch (error) {
  log.error("transcription failed", { error });

  // Recording again can't fix a missing key, so the interviewer says so.
  const status = (error as { status?: number }).status;
  const setupProblem = !hasClaudeKey() || status === 401 || status === 403;

  return res.status(setupProblem ? 503 : 500).json({
    success: false,
    setupProblem,
    message: setupProblem
      ? "The question service isn't set up. Check ANTHROPIC_API_KEY in apps/backend/.env, then restart the backend."
      : error instanceof ServiceDownError
        ? error.message
        : "Your answer didn't go through.",
  });
}
  }
);
app.post("/api/v1/speak", authenticate, voiceLimit, body(schemas.speak), async (req, res) => {
  try {

    const { text } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: "Text is required",
      });
    }

    const cleanedText = text
      .replace(/\\n/g, " ")
      .replace(/\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const audio = await generateSpeech(cleanedText);

    res.setHeader("Content-Type", "audio/wav");

    return res.send(audio);

  } catch (error) {
    log.error("speak failed", { error: error });

    return res.status(error instanceof ServiceDownError ? 503 : 500).json({
      success: false,
      message: error instanceof ServiceDownError ? error.message : "Failed to generate speech",
    });
  }
});
// Checked while the interview is being set up.
app.get("/api/v1/interview/ready", authenticate, async (req, res) => {
  // The voice services sleep when nobody uses them, so this wakes them up.
  await Promise.all([wakeWhisper(), wakeKokoro()]);
  return res.json({ success: true, questions: hasClaudeKey() });
});

app.post(
  "/api/v1/interview/start",
  authenticate,
  body(schemas.interview),
  async (req: AuthRequest, res) => {

    try {
      const { interviewId } = req.body || {};

      if (!interviewId) {
        return res.status(400).json({
          success: false,
          message: "Interview ID is required",
        });
      }

      
      // FIND INTERVIEW

      const interview = await prisma.interview.findFirst({
        where: {
          id: interviewId,
          userId: req.userId,
        },
      });

      if (!interview) {
        return res.status(404).json({
          success: false,
          message: "Interview not found",
        });
      }


      if (!interview.isActive) {
        return res.status(400).json({
          success: false,
          stopped: true,
          message: "Interview has already been stopped.",
        });
      }


      // After a page refresh, carry on with the question that is waiting.
      if (interview.previousQuestion) {
        const round =
          interview.stage === CODE_STAGE ? await prepareCodeRound(interview) : null;

        return res.json({
          success: true,
          question: interview.previousQuestion,
          stage: interview.stage ?? "Introduction",
          code: round ? codeForCandidate(round) : undefined,
          finished: interview.stage === FINAL_STAGE,
        });
      }

      // Takes a while, so it runs during the first stages. It handles its own errors.
      prepareCodeRound(interview).catch((error) => log.error("code round failed", { error }));

      const question = `Hello ${
        interview.candidateName || "there"
      }, welcome to the interview! It's great to have you here. How are you doing today?`;

      // Saved together, so the interview never starts without its first question.
      await prisma.$transaction([
        prisma.interview.update({
          where: { id: interviewId },
          data: {
            previousQuestion: question,
            stage: "Introduction",
            status: "InProgress",
          },
        }),
        prisma.message.create({
          data: {
            interviewId,
            message: question,
            type: MessageType.Assistant,
          },
        }),
      ]);

      return res.json({
        success: true,
        question,
        stage: "Introduction",
        finished: false,
      });
    } catch (err) {
      log.error("start interview failed", { error: err });

      return res.status(500).json({
        success: false,
        message:
          "Failed to start interview",
      });
    }
  }
);

//TODO this is code for to stop the interview if we enter into  the previous page
app.post(
  "/api/v1/interview/stop",
  authenticate,
  body(schemas.stop),
  async (req: AuthRequest, res) => {

    try {
      const { interviewId, duration } = req.body || {};

      if (!interviewId) {
        return res.status(400).json({
          success: false,
          message: "Interview ID is required",
        });
      }

      // Make sure this interview belongs to the logged-in user
      const interview = await prisma.interview.findFirst({
        where: {
          id: interviewId,
          userId: req.userId,
        },
      });

      if (!interview) {
        return res.status(404).json({
          success: false,
          message: "Interview not found",
        });
      }

      const messages = await prisma.message.findMany({
        where: {
          interviewId,
          type: MessageType.User,
        },
      });

      const questionsAnswered = messages.length;

      await prisma.interview.update({
        where: {
          id: interviewId,
        },
        data: {
          isActive: false,
          duration: duration ?? interview.duration,
          status: "Done",
        },
      });

      if (questionsAnswered === 0) {
        return res.json({
          success: true,
          completed: false,
          questionsAnswered: 0,
          duration: duration ?? 0,
          message: "Interview ended before answering any questions.",
        });
      }

      // Already scored: send the saved report rather than paying to score it
      // again. Covers a repeated click or a retried request.
      const saved = await prisma.interviewAnalytics.findUnique({ where: { interviewId } });
      if (saved && saved.overallScore > 0) {
        return res.json({
          success: true,
          completed: true,
          questionsAnswered,
          analytics: saved,
          duration: duration ?? interview.duration ?? 0,
          message: "Interview stopped successfully.",
        });
      }

      const conversationMessages = await prisma.message.findMany({
        where: {
          interviewId,
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      forgetCodeRound(interviewId);
      const codeRound = await prisma.codeRound.findFirst({
        where: { interviewId, attempts: { gt: 0 } },
      });

      let conversation = conversationMessages
        .map((msg) => {
          const speaker =
            msg.type === MessageType.Assistant
              ? "Interviewer"
              : "Candidate";

          return `${speaker}: ${msg.message}`;
        })
        .join("\n\n");

      if (codeRound) conversation += `\n\n${describeCodeRound(codeRound)}`;

      let analytics;

try {

  analytics = await generateInterviewAnalytics(conversation);
} catch (analyticsError) {
  // Never store made-up scores. The result page offers a retry.
  log.error("analytics generation failed", { error: analyticsError });

  return res.json({
    success: true,
    completed: true,
    evaluationFailed: true,
    questionsAnswered,
    duration: duration ?? interview.duration,
    message: "The interview was saved, but the evaluation could not be generated.",
  });
}

      await prisma.interviewAnalytics.upsert({
        where: {
          interviewId,
        },

        update: {
          overallScore: analytics.overallScore,
          technicalScore: analytics.technicalScore,
          communicationScore: analytics.communicationScore,
          confidenceScore: analytics.confidenceScore,
          problemSolvingScore: analytics.problemSolvingScore,
          strengths: analytics.strengths,
          improvements: analytics.improvements,
          feedback: analytics.feedback,
        },

        create: {
          interviewId,
          overallScore: analytics.overallScore,
          technicalScore: analytics.technicalScore,
          communicationScore: analytics.communicationScore,
          confidenceScore: analytics.confidenceScore,
          problemSolvingScore: analytics.problemSolvingScore,
          strengths: analytics.strengths,
          improvements: analytics.improvements,
          feedback: analytics.feedback,
        },
      });

      return res.json({
      success: true,
      completed: true,
      questionsAnswered,
      analytics,
      duration: duration ?? 0,
      message: "Interview stopped successfully.",
    });
    } catch (err) {
      log.error("stop interview failed", { error: err });

      return res.status(500).json({
        success: false,
        message: "Failed to stop interview",
      });
    }
  }
);

app.get(
  "/api/v1/interview/:id/analytics",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid interview ID",
        });
      }

      // Check that this interview belongs to the logged-in user
      const interview = await prisma.interview.findFirst({
        where: {
          id,
          userId: req.userId,
        },
      });

      if (!interview) {
        return res.status(404).json({
          success: false,
          message: "Interview not found",
        });
      }

      const [analytics, questionCount, codeRound] = await Promise.all([
        prisma.interviewAnalytics.findUnique({ where: { interviewId: id } }),
        prisma.message.count({ where: { interviewId: id, type: MessageType.Assistant } }),
        prisma.codeRound.findFirst({ where: { interviewId: id, shownAt: { not: null } } }),
      ]);

      if (!analytics) {
        return res.status(404).json({
          success: false,
          message: "Analytics not found for this interview.",
        });
      }

const date = interview.createdAt;

const duration = interview.duration;


return res.json({
  success: true,

  analytics: {
    ...analytics,
    createdAt: interview.createdAt,
  },

  codeRound,

  questionCount,

  duration,

  date,
});
    } catch (error) {
      log.error("error fetching analytics", { error: error });

      return res.status(500).json({
        success: false,
        message: "Failed to fetch analytics.",
      });
    }
  }
);

// Lists come a page at a time. `cursor` is the last ID of the page before.
function pageOf(query: Record<string, unknown>) {
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
  const cursor = typeof query.cursor === "string" && query.cursor ? query.cursor : undefined;
  return {
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    // The extra row only says whether there is another page.
    split: <T extends { id: string }>(rows: T[]) => ({
      items: rows.slice(0, limit),
      nextCursor: rows.length > limit ? rows[limit - 1]!.id : null,
    }),
  };
}

app.get(
  "/api/v1/interviews/analytics",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const { split, ...page } = pageOf(req.query);
      const rows = await prisma.interviewAnalytics.findMany({
        where: {
          interview: {
            userId: req.userId,
          },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...page,
      });
      const { items, nextCursor } = split(rows);

      return res.json({
        success: true,
        analytics: items,
        nextCursor,
      });
    } catch (error) {
      log.error("error fetching all analytics", { error: error });

      return res.status(500).json({
        success: false,
        message: "Failed to fetch interview analytics.",
      });
    }
  }
);

// Every scored interview, with only what the home page's graph and averages need.
app.get(
  "/api/v1/interviews/scores",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const interviews = await prisma.interview.findMany({
        where: { userId: req.userId, analytics: { overallScore: { gt: 0 } } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          createdAt: true,
          analytics: {
            select: {
              overallScore: true,
              technicalScore: true,
              communicationScore: true,
              confidenceScore: true,
              problemSolvingScore: true,
              improvements: true,
            },
          },
        },
      });
      const unscored = await prisma.interview.count({
        where: { userId: req.userId, NOT: { analytics: { overallScore: { gt: 0 } } } },
      });

      return res.json({ success: true, interviews, unscored });
    } catch (error) {
      log.error("error fetching scores", { error: error });
      return res.status(500).json({ success: false, message: "Your scores couldn't load." });
    }
  }
);


app.get(
  "/api/v1/interview/:id/conversation",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;

      // Make sure interview ID exists
      if (typeof id !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid interview ID",
        });
      }

      // Make sure this interview belongs to the logged-in user
      const interview = await prisma.interview.findFirst({
        where: {
          id: id,
          userId: req.userId,
        },
      });

      if (!interview) {
        return res.status(404).json({
          success: false,
          message: "Interview not found",
        });
      }

      // Get conversation
      const messages = await prisma.message.findMany({
        where: {
          interviewId: id,
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      return res.json({
        success: true,
        messages,
      });
    } catch (error) {
      log.error("error fetching conversation", { error: error });

      return res.status(500).json({
        success: false,
        message: "Failed to fetch interview conversation.",
      });
    }
  }
);

app.get(
  "/api/v1/interviews/history",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const { split, ...page } = pageOf(req.query);
      const rows = await prisma.interview.findMany({
        where: {
          userId: req.userId,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        // Only what the history list shows, not the resume or GitHub data.
        select: {
          id: true,
          createdAt: true,
          status: true,
          analytics: { select: { overallScore: true } },
        },
        ...page,
      });
      const { items, nextCursor } = split(rows);

      return res.json({
        success: true,
        interviews: items,
        nextCursor,
      });
    } catch (error) {
      log.error("error fetching interview history", { error: error });

      return res.status(500).json({
        success: false,
        message: "Failed to fetch interview history.",
      });
    }
  }
);
// Turns account errors into answers the website can show.
function sendAuthError(res: express.Response, error: unknown, fallback: string) {
  if (error instanceof AuthError) {
    return res.status(error.status).json({ success: false, message: error.message, ...error.extra });
  }
  if (error instanceof LockedError) {
    return res.status(429).json({ success: false, message: error.message });
  }
  log.error(fallback, { error });
  return res.status(500).json({ success: false, message: `${fallback} Try again.` });
}

app.post("/api/v1/auth/register", authLimit, body(schemas.register), async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const { user, verifyNeeded } = await registerUser(name, email, password);
    if (verifyNeeded) {
      return res.status(201).json({
        success: true,
        verifyNeeded: true,
        message: "Check your inbox. Open the link we sent to confirm your email, then log in.",
      });
    }
    return res.status(201).json(signedIn(req, res, user));
  } catch (error) {
    return sendAuthError(res, error, "Registration failed.");
  }
});

app.post("/api/v1/auth/login", authLimit, body(schemas.login), async (req, res) => {
  try {
    const { email, password, googleCredential } = req.body;
    const user = await loginUser(email, password);

    // Sent when someone with a password account has just chosen Google.
    if (googleCredential) {
      await connectGoogle(user.id, await verifyGoogleCredential(googleCredential));
    }

    return res.json(signedIn(req, res, user));
  } catch (error) {
    return sendAuthError(res, error, "Login failed.");
  }
});

app.post("/api/v1/auth/logout", (req, res) => {
  clearSessionCookie(req, res);
  return res.json({ success: true });
});

// Says who is signed in. Also moves browsers from the old stored token to
// the cookie.
app.get("/api/v1/auth/me", authenticate, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { name: true, email: true },
  });
  if (!user) return res.status(401).json({ success: false, message: "Please log in again." });
  return res.json({ success: true, user });
});

app.post("/api/v1/auth/forgot-password", authLimit, body(schemas.emailOnly), async (req, res) => {
  try {
    await requestPasswordReset(req.body.email);
    return res.json({
      success: true,
      message: "If an account uses this email, a reset link is on its way. It works for 30 minutes.",
    });
  } catch (error) {
    return sendAuthError(res, error, "The reset email wasn't sent.");
  }
});

app.post("/api/v1/auth/reset-password", authLimit, body(schemas.resetPassword), async (req, res) => {
  try {
    const user = await resetPassword(req.body.token, req.body.password);
    return res.json(signedIn(req, res, user));
  } catch (error) {
    return sendAuthError(res, error, "Your password wasn't changed.");
  }
});

app.post("/api/v1/auth/verify-email", authLimit, body(schemas.token), async (req, res) => {
  try {
    const user = await verifyEmail(req.body.token);
    return res.json(signedIn(req, res, user));
  } catch (error) {
    return sendAuthError(res, error, "Your email wasn't confirmed.");
  }
});

app.post("/api/v1/auth/resend-verification", authLimit, body(schemas.emailOnly), async (req, res) => {
  try {
    await resendVerification(req.body.email);
    return res.json({ success: true, message: "If that account still needs confirming, a new link is on its way." });
  } catch (error) {
    return sendAuthError(res, error, "The email wasn't sent.");
  }
});


app.get("/api/v1/reviews", async (req, res) => {
  try {
    return res.json({ success: true, ...(await listReviews()) });
  } catch (error) {
    log.error("error reading reviews", { error: error });
    return res.status(500).json({ success: false, message: "Reviews couldn't load." });
  }
});

app.get("/api/v1/reviews/mine", authenticate, async (req: AuthRequest, res) => {
  try {
    return res.json({ success: true, review: await getReview(req.userId!) });
  } catch (error) {
    log.error("error reading a review", { error: error });
    return res.status(500).json({ success: false, message: "Your review couldn't load." });
  }
});

app.put("/api/v1/reviews/mine", authenticate, async (req: AuthRequest, res) => {
  try {
    await saveReview(req.userId!, req.body);
    return res.json({ success: true });
  } catch (error) {
    if (error instanceof ReviewError) {
      return res.status(400).json({ success: false, message: error.message });
    }
    log.error("error saving a review", { error: error });
    return res.status(500).json({ success: false, message: "Your review wasn't saved. Try again." });
  }
});

app.delete("/api/v1/reviews/mine", authenticate, async (req: AuthRequest, res) => {
  try {
    await deleteReview(req.userId!);
    return res.json({ success: true });
  } catch (error) {
    log.error("error deleting a review", { error: error });
    return res.status(500).json({ success: false, message: "Your review wasn't deleted. Try again." });
  }
});

// The browser asks for the version first, and only downloads a file when it
// doesn't already hold that version.
app.get("/api/v1/media/:name", async (req, res) => {
  try {
    if (!MEDIA_NAME.test(req.params.name)) {
      return res.status(404).json({ success: false, message: "File not found." });
    }
    const version = await getMediaVersion(req.params.name);
    if (!version) {
      return res.status(404).json({ success: false, message: "That file hasn't been added yet." });
    }
    return res.json({ success: true, version });
  } catch (error) {
    log.error("error reading a media version", { error: error });
    return res.status(500).json({ success: false, message: "The file couldn't load." });
  }
});

app.get("/api/v1/media/:name/:version", async (req, res) => {
  try {
    if (!MEDIA_NAME.test(req.params.name)) {
      return res.status(404).json({ success: false, message: "File not found." });
    }
    const media = await getMedia(req.params.name, req.params.version);
    if (!media) {
      return res.status(404).json({ success: false, message: "File not found." });
    }

    // A changed file gets a new version, and so a new address.
    res.setHeader("Content-Type", media.mimeType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    // Sent in parts of 3 MB, because the host limits one response to 4.5 MB.
    // The browser asks for each part and joins them.
    const file = Buffer.from(media.data);
    const parts = Math.max(1, Math.ceil(file.length / MEDIA_PART_SIZE));
    const part = Number(req.query.part ?? 0);
    if (!Number.isInteger(part) || part < 0 || part >= parts) {
      return res.status(404).json({ success: false, message: "File part not found." });
    }
    res.setHeader("X-Media-Parts", String(parts));
    res.setHeader("Access-Control-Expose-Headers", "X-Media-Parts");
    return res.end(file.subarray(part * MEDIA_PART_SIZE, (part + 1) * MEDIA_PART_SIZE));
  } catch (error) {
    log.error("error reading a media file", { error: error });
    return res.status(500).json({ success: false, message: "The file couldn't load." });
  }
});

// The client ID is public. The login page uses it to show Google's button.
app.get("/api/v1/auth/google", (req, res) => {
  return res.json({
    success: true,
    clientId: process.env.GOOGLE_CLIENT_ID || null,
  });
});

app.post("/api/v1/auth/google", authLimit, body(schemas.google), async (req, res) => {
  try {
    const profile = await verifyGoogleCredential(req.body.credential);
    const user = await signInWithGoogle(profile);
    log.info("audit", { event: "login_google", userId: user.id });
    return res.json(signedIn(req, res, user));
  } catch (error) {
    if (error instanceof PasswordNeededError) {
      return res.status(409).json({
        success: false,
        passwordNeeded: true,
        email: error.email,
        message: error.message,
      });
    }

    log.warn("google login failed", { error });

    return res.status(401).json({
      success: false,
      message: "Google sign-in didn't work. Try again.",
    });
  }
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Errors that reach here: oversized or wrong uploads, broken JSON, and bugs.
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(error);
  if (error instanceof UploadError) {
    return res.status(400).json({ success: false, message: error.message });
  }
  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "That file is too large. Resumes can be up to 5 MB."
        : "That upload wasn't accepted.";
    return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ success: false, message });
  }
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "The request wasn't valid JSON." });
  }
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "That request is too large." });
  }
  log.error("unhandled error", { path: req.path, error });
  return res.status(500).json({ success: false, message: "Something went wrong. Try again." });
});


const PORT = Number(process.env.PORT) || 3001;

// Started only when this file is run, not when tests import the app.
if (import.meta.main) {
  startErrorTracking();

  const server = app.listen(PORT, () => {
    startJobs();
    log.info("server started", { port: PORT });

    saveMedia().catch((error) =>
      log.error("welcome audio and video could not be saved to the database", { error })
    );

    if (!hasClaudeKey()) {
      log.warn(
        "ANTHROPIC_API_KEY is not set in apps/backend/.env. Interview questions and evaluations need it."
      );
    }
  });

  // Interview scoring can take a few minutes; anything longer is stuck.
  server.requestTimeout = 5 * 60 * 1000;
  server.headersTimeout = 60 * 1000;
  server.keepAliveTimeout = 65 * 1000;

  // On a deploy or scale-down the host sends SIGTERM. The server stops
  // taking new requests, lets running ones finish, finishes the current job,
  // and closes the database pool. After 25 seconds it exits anyway.
  let closing = false;
  const shutdown = async (signal: string) => {
    if (closing) return;
    closing = true;
    markShuttingDown();
    log.info("shutting down", { signal });
    setTimeout(() => {
      log.warn("shutdown took too long, exiting");
      process.exit(1);
    }, 25_000).unref();

    await new Promise<void>((resolve) => server.close(() => resolve()));
    await stopJobs();
    await prisma.$disconnect().catch(() => {});
    redisClient?.close();
    await flushErrors();
    log.info("shut down cleanly");
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  process.on("unhandledRejection", (error) => log.error("unhandled promise rejection", { error }));
}

export { app };
