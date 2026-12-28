import express from "express";
import cors from "cors";
import multer from "multer";
import compression from "compression";
import zlib from "zlib";
import "dotenv/config";
import { prisma } from "./db"; 
import { preInterviewBody } from "./type";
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
import { registerUser, loginUser } from "./auth/auth";
import { authenticate } from "./auth/middleware";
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

const upload = multer({
  // Hosts often only allow writing to the temporary folder.
  dest: process.env.UPLOAD_DIR || "uploads/",
});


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
app.use(cors());
app.use(express.json());

app.post(
  "/api/v1/pre-interview",
  authenticate,
  upload.single("resume"),
  async (req: AuthRequest, res) => {
    try {
      
      if (!req.userId) {
          return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

const userId = req.userId;
      console.log("req.body:", req.body);

const { success, data } = preInterviewBody.safeParse(req.body);

if (!success) {
  return res.status(411).json({
    success: false,
    message: "Incorrect body",
  });
}
      let resumeText = "";
let candidateName = "";

if (req.file) {

    resumeText = await readPdf(req.file.path);


  
    candidateName =
      extractCandidateName(resumeText);
        
      console.log(candidateName);
   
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
  console.log("RESUME CREATE DATA:", {
  userId,
  fileName: req.file?.originalname,
  textLength: resumeText.length,
  hash: resumeHash,
});

  const newResume = await prisma.resume.create({
    data: {
      userId,
      fileName: req.file?.originalname ?? "resume.pdf",
      text: resumeText,
      hash: resumeHash,
    },
  });

  const chunks = splitTextIntoChunks(resumeText);

  if (chunks.length > 0) {
    const chunkData = [];

for (let index = 0; index < chunks.length; index++) {
  const chunk = chunks[index]!;

  const embedding = await generateEmbedding(chunk);

  chunkData.push({
    resumeId: newResume.id,
    content: chunk,
    chunkIndex: index,
    embedding: embedding as any,
  });
}

if (chunkData.length > 0) {
  await prisma.resumeChunk.createMany({
    data: chunkData,
  });
}
  }

  resume = newResume;

  console.log("NEW RESUME SAVED:", resume.id);
} else {
  console.log("EXISTING RESUME REUSED:", resume.id);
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
  console.error("FULL ERROR:", error);

  return res.status(500).json({
    success: false,
    message: error instanceof Error ? error.message : String(error),
  });
}
  }
);
app.post(
  "/api/v1/transcribe",
  authenticate,
  upload.single("audio"),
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

      console.log("Interview ID:", interviewId);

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

      console.log("TRANSCRIPT:", transcript.text);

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

        const selectedLine = Number(req.body.line) || null;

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

      // 9. Update interview
      await prisma.interview.update({
        where: {
          id: interviewId,
        },

        data: {
          previousQuestion: question,
          previousAnswer: transcript.text,
          stage: nextStage,
          stageQuestionCount: questionCount,
        },
      });

      // 10. Save conversation
      // Separate timestamps keep the answer before the next question.
      const now = Date.now();

      await prisma.message.createMany({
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
      });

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
  console.error(" TRANSCRIPTION ERROR ");
  console.error(error);

  // Recording again can't fix a missing key, so the interviewer says so.
  const status = (error as { status?: number }).status;
  const setupProblem = !hasClaudeKey() || status === 401 || status === 403;

  return res.status(setupProblem ? 503 : 500).json({
    success: false,
    setupProblem,
    message: setupProblem
      ? "The question service isn't set up. Check ANTHROPIC_API_KEY in apps/backend/.env, then restart the backend."
      : "Your answer didn't go through.",
  });
}
  }
);
app.post("/api/v1/speak", authenticate, async (req, res) => {
  try {
    console.log(" SPEAK ");
    console.log("BODY:", req.body);

    const { text } = req.body;

    console.log("TEXT:", text);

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

    console.log("CLEANED TEXT:", cleanedText);

    const audio = await generateSpeech(cleanedText);

    console.log("AUDIO GENERATED:", !!audio);

    res.setHeader("Content-Type", "audio/wav");

    return res.send(audio);

  } catch (error) {
    console.error("SPEAK ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate speech",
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
  async (req: AuthRequest, res) => {
    console.log("🔥 START ROUTE HIT");
    console.log("BODY:", req.body);

    try {
      const { interviewId } = req.body || {};

      if (!interviewId) {
        return res.status(400).json({
          success: false,
          message: "Interview ID is required",
        });
      }

      
      // FIND INTERVIEW

      console.log("🔥 Finding interview...");

      const interview = await prisma.interview.findFirst({
        where: {
          id: interviewId,
          userId: req.userId,
        },
      });

      console.log(
        "🔥 Interview found:",
        !!interview
      );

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
      prepareCodeRound(interview).catch(console.error);

      const question = `Hello ${
        interview.candidateName || "there"
      }, welcome to the interview! It's great to have you here. How are you doing today?`;

      await prisma.interview.update({
        where: {
          id: interviewId,
        },

        data: {
          previousQuestion: question,
          stage: "Introduction",
          status: "InProgress",
        },
      });

      await prisma.message.create({
        data: {
          interviewId,
          message: question,
          type: MessageType.Assistant,
        },
      });

      console.log(
        "🔥 START ROUTE SUCCESS"
      );

      return res.json({
        success: true,
        question,
        stage: "Introduction",
        finished: false,
      });
    } catch (err) {
      console.error(
        "🔥 START INTERVIEW ERROR:",
        err
      );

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
  async (req: AuthRequest, res) => {
    console.log("STOP endpoint called");
    console.log(req.body);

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
  console.log("🔥 Generating analytics...");

  analytics = await generateInterviewAnalytics(conversation);

  console.log("🔥 Analytics generated:", analytics);
} catch (analyticsError) {
  // Never store made-up scores. The result page offers a retry.
  console.error("ANALYTICS GENERATION ERROR:", analyticsError);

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
      console.error("Stop interview error:", err);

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
      console.error("Error fetching analytics:", error);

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
      console.error("Error fetching all analytics:", error);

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
      console.error("Error fetching scores:", error);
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
      console.error("Error fetching conversation:", error);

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
      console.error("Error fetching interview history:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch interview history.",
      });
    }
  }
);
app.post("/api/v1/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    const user = await registerUser(name, email, password);

    return res.status(201).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Register error:", error);

    return res.status(400).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Registration failed",
    });
  }
});

app.post("/api/v1/auth/login", async (req, res) => {
  try {
    const { email, password, googleCredential } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const result = await loginUser(email, password);

    // Sent when someone with a password account has just chosen Google.
    if (googleCredential) {
      await connectGoogle(
        result.user.id,
        await verifyGoogleCredential(googleCredential)
      );
    }

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(401).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Login failed",
    });
  }
});

app.get("/api/v1/reviews", async (req, res) => {
  try {
    return res.json({ success: true, ...(await listReviews()) });
  } catch (error) {
    console.error("Error reading reviews:", error);
    return res.status(500).json({ success: false, message: "Reviews couldn't load." });
  }
});

app.get("/api/v1/reviews/mine", authenticate, async (req: AuthRequest, res) => {
  try {
    return res.json({ success: true, review: await getReview(req.userId!) });
  } catch (error) {
    console.error("Error reading a review:", error);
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
    console.error("Error saving a review:", error);
    return res.status(500).json({ success: false, message: "Your review wasn't saved. Try again." });
  }
});

app.delete("/api/v1/reviews/mine", authenticate, async (req: AuthRequest, res) => {
  try {
    await deleteReview(req.userId!);
    return res.json({ success: true });
  } catch (error) {
    console.error("Error deleting a review:", error);
    return res.status(500).json({ success: false, message: "Your review wasn't deleted. Try again." });
  }
});

// The browser asks for the version first, and only downloads a file when it
// doesn't already hold that version.
app.get("/api/v1/media/:name", async (req, res) => {
  try {
    const version = await getMediaVersion(req.params.name);
    if (!version) {
      return res.status(404).json({ success: false, message: "That file hasn't been added yet." });
    }
    return res.json({ success: true, version });
  } catch (error) {
    console.error("Error reading a media version:", error);
    return res.status(500).json({ success: false, message: "The file couldn't load." });
  }
});

app.get("/api/v1/media/:name/:version", async (req, res) => {
  try {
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
    console.error("Error reading a media file:", error);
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

app.post("/api/v1/auth/google", async (req, res) => {
  try {
    const profile = await verifyGoogleCredential(req.body?.credential);

    return res.json({
      success: true,
      ...(await signInWithGoogle(profile)),
    });
  } catch (error) {
    if (error instanceof PasswordNeededError) {
      return res.status(409).json({
        success: false,
        passwordNeeded: true,
        email: error.email,
        message: error.message,
      });
    }

    console.error("Google login error:", error);

    return res.status(401).json({
      success: false,
      message: "Google sign-in didn't work. Try again.",
    });
  }
});

app.use((req, res) => {
  console.log("❌ UNMATCHED ROUTE:", req.method, req.url);

  res.status(404).json({
    success: false,
    message: "Route not found",
    method: req.method,
    url: req.url,
  });
});

const PORT = Number(process.env.PORT) || 3001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  saveMedia().catch((error) =>
    console.error("The welcome and video could not be saved to the database:", error)
  );

  if (!hasClaudeKey()) {
    console.warn(
      "ANTHROPIC_API_KEY is not set in apps/backend/.env. Interview questions and evaluations need it."
    );
  }
});