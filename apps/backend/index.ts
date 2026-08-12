import express from "express";
import cors from "cors";
import multer from "multer";
import "dotenv/config";
import { prisma } from "./db"; 
import { preInterviewBody } from "./type";
import { getGithubData } from "./github"; // adjust if your file name is different
import { readPdf } from "./pdfReader";    // adjust if your file name is different
import { transcribeAudio } from "./whisper";
import { generateInterviewQuestion } from "./groq";
import type { InterviewContext } from "./memoryInterview"; // Imports interview context type
import { MessageType } from "./generated/prisma/client";
import { getNextStage } from "./interviewStage"; // Stage transition helper
import { generateSpeech } from "./kokoro";
import { extractCandidateName } from "./resumeParser";
import { generateInterviewAnalytics } from "./groq";
import { registerUser, loginUser } from "./auth/auth";
import { authenticate } from "./auth/middleware";
import type { AuthRequest } from "./auth/middleware";
import crypto from "crypto";
import { generateEmbedding } from "./Embedding";
import { retrieveRelevantChunks } from "./Retrieval";
const app = express();

const upload = multer({
  dest: "uploads/",
});


function splitTextIntoChunks(text: string, chunkSize = 800) {
  const words = text.split(/\s+/);
  const chunks: string[] = [];

  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(" "));
  }

  return chunks.filter((chunk) => chunk.trim().length > 0);
}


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
        console.log("========== CANDIDATE NAME ==========");
  console.log(candidateName);
  console.log("====================================");
   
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
  upload.single("audio"),
  async (req, res) => {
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
      const interview = await prisma.interview.findUnique({
        where: {
          id: interviewId,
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

      // 5. Get previous messages
      const messages = await prisma.message.findMany({
        where: {
          interviewId,
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      console.log("Messages found:", messages.length);

      // 6. Transcribe audio
      const transcript = await transcribeAudio(req.file.path);

      const answer = transcript.text.trim().toLowerCase();

      console.log("TRANSCRIPT:", transcript.text);

      // 7. Check if candidate wants question repeated
      const repeatQuestion =
        answer.includes("repeat") ||
        answer.includes("say the question again") ||
        answer.includes("ask the question again") ||
        answer.includes("could you repeat") ||
        answer.includes("can you repeat");

      if (repeatQuestion) {
        const question = interview.previousQuestion ?? "";

        const audio = await generateSpeech(question);

        return res.json({
          success: true,
          transcript,
          question,
          audioGenerated: !!audio,
          repeated: true,
        });
      }

      // 8. Invalid/unclear answers
      const invalidAnswers = [
        "",
        "you",
        "thank you",
        "yeah",
        "yes",
        "ok",
        "okay",
        "hmm",
        "uh",
        "um",
      ];

      if (invalidAnswers.includes(answer)) {
        const repeatQuestion =
          `Sorry, I couldn't clearly hear your answer. ${interview.previousQuestion}`;

        const audio = await generateSpeech(repeatQuestion);

        return res.json({
          success: true,
          transcript,
          question: repeatQuestion,
          audioGenerated: !!audio,
        });
      }

      // 9. Check if candidate wants to skip
      const skipped =
        answer.includes("don't know") ||
        answer.includes("dont know") ||
        answer.includes("no idea") ||
        answer.includes("skip") ||
        answer.includes("next question") ||
        answer.includes("can't answer");

      // 10. Current stage
      let nextStage = interview.stage ?? "Introduction";

      let questionCount =
        interview.stageQuestionCount ?? 0;

      let question = "";
      let audio: Buffer | null = null;

      // 11. Check greeting
      const isGreetingQuestion =
        interview.previousQuestion?.includes(
          "How are you doing today?"
        );

      if (isGreetingQuestion) {
        nextStage = "Introduction";
        questionCount = 0;

        question =
          "Could you please introduce yourself and tell me a little about your background and experience as a Full Stack Developer?";

        audio = await generateSpeech(question);

      } else {

        // 12. Increase question count
        if (!skipped) {
          questionCount++;
        }

        // 13. Stage transitions
        if (
          nextStage === "Introduction" &&
          questionCount >= 1
        ) {
          nextStage = "Resume";
          questionCount = 0;
        }

        else if (
          nextStage === "Resume" &&
          questionCount >= 3
        ) {
          nextStage = "GitHub";
          questionCount = 0;
        }

        else if (
          nextStage === "GitHub" &&
          questionCount >= 2
        ) {
          nextStage = "Technical";
          questionCount = 0;
        }

        else if (
          nextStage === "Technical" &&
          questionCount >= 8
        ) {
          nextStage = "HR";
          questionCount = 0;
        }

        else if (
          nextStage === "HR" &&
          questionCount >= 3
        ) {
          nextStage = "Feedback";
          questionCount = 0;
        }
        
        
        // 14. Create interview context
        let relevantResumeText = interview.resumeText;
console.log("🔥 Resume ID:", interview.resumeId);
if (interview.resumeId) {
    console.log("🔥 RAG STARTED");
  const relevantChunks = await retrieveRelevantChunks(
    interview.resumeId,
    transcript.text,
    3
  );
  console.log("🔥 Chunks found:", relevantChunks.length);
  relevantResumeText = relevantChunks
    .map((chunk) => chunk.content)
    .join("\n\n");

  console.log("========== RAG CHUNKS ==========");
  console.log(relevantResumeText);
  console.log("================================");
}

const context: InterviewContext = {
  candidateName: interview.candidateName ?? "",
  role: "Full Stack Developer",
  experience: "Fresher",
  stage: nextStage,

  previousQuestion:
    interview.previousQuestion ??
    "Please introduce yourself.",

  previousAnswer: transcript.text,

  history: [
    ...messages.map(
      (msg) => `${msg.type}: ${msg.message}`
    ),
    `User: ${transcript.text}`,
  ],

  resumeText: relevantResumeText,
};
        // 15. Generate next question
        question =
          (await generateInterviewQuestion(context)) ?? "";

        question = question
          .replace(/\n+/g, " ")
          .replace(/\s+/g, " ")
          .trim();

        // 16. Generate speech
        audio = await generateSpeech(question);
      }

      // 17. Update interview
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

      // 18. Save conversation
      await prisma.message.createMany({
        data: [
          {
            message: transcript.text,
            type: MessageType.User,
            interviewId,
          },
          {
            message: question,
            type: MessageType.Assistant,
            interviewId,
          },
        ],
      });

      // 19. Send response
      return res.json({
        success: true,
        transcript,
        question,
        audioGenerated: !!audio,
      });

    } catch (error) {
  console.error("========== TRANSCRIPTION ERROR ==========");
  console.error(error);
  console.error("==========================================");

  return res.status(500).json({
    success: false,
    message: error instanceof Error
      ? error.message
      : String(error),
  });
}
  }
);
// 👇 PASTE HERE
app.post("/api/v1/speak", async (req, res) => {
  try {
    console.log("========== SPEAK ==========");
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
console.log("REGISTERING /api/v1/interview/start");
app.post(
  "/api/v1/interview/start",
  authenticate,
  async (req: AuthRequest, res) => {
    console.log("🔥 START ROUTE HIT");
    console.log("BODY:", req.body);
    console.log("USER:", req.userId);

    try {
      const { interviewId } = req.body || {};

      if (!interviewId) {
        return res.status(400).json({
          success: false,
          message: "Interview ID is required",
        });
      }

      // =====================================================
      // FIND INTERVIEW
      // =====================================================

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

      // =====================================================
      // CHECK IF ALREADY STOPPED
      // =====================================================

      if (!interview.isActive) {
        return res.status(400).json({
          success: false,
          stopped: true,
          message: "Interview has already been stopped.",
        });
      }

      // =====================================================
      // CREATE INTERVIEW CONTEXT
      // =====================================================

      const context: InterviewContext = {
        candidateName:
          interview.candidateName ?? "",

        role: "Full Stack Developer",

        experience: "Fresher",

        stage:
          interview.stage ?? "Introduction",

        previousQuestion:
          interview.previousQuestion ?? "",

        previousAnswer:
          interview.previousAnswer ?? "",

        history: [],

        resumeText:
          interview.resumeText,
      };

      let question: string;

      // =====================================================
      // FIRST QUESTION
      // =====================================================

     if (!interview.previousQuestion) {
      question = `Hello ${
        interview.candidateName ?? "there"
      }, welcome to the interview! It's great to have you here. How are you doing today?`;

        console.log(
          "🔥 First introduction question generated."
        );
      } else {
        // ===================================================
        // NEXT QUESTION
        // ===================================================

        console.log(
          "🔥 Generating next interview question..."
        );

        question =
          await generateInterviewQuestion(
            context
          );

        console.log(
          "🔥 Next question generated:",
          question
        );
      }

      // =====================================================
      // SAVE QUESTION
      // =====================================================

      console.log(
        "🔥 Saving previous question..."
      );

      await prisma.interview.update({
        where: {
          id: interviewId,
        },

        data: {
          previousQuestion: question,
        },
      });

      // =====================================================
      // SAVE ASSISTANT MESSAGE
      // =====================================================

      console.log(
        "🔥 Saving assistant message..."
      );

      await prisma.message.create({
        data: {
          interviewId,

          message: question,

          type: MessageType.Assistant,
        },
      });

      // =====================================================
      // RETURN QUESTION
      // =====================================================

      console.log(
        "🔥 START ROUTE SUCCESS"
      );

      return res.json({
        success: true,
        question,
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
    console.log("USER:", req.userId);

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
          duration: duration ?? 0,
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

      const conversation = conversationMessages
        .map((msg) => {
          const speaker =
            msg.type === MessageType.Assistant
              ? "Interviewer"
              : "Candidate";

          return `${speaker}: ${msg.message}`;
        })
        .join("\n\n");

      let analytics;

try {
  console.log("🔥 Generating analytics...");

  analytics = await generateInterviewAnalytics(conversation);

  console.log("🔥 Analytics generated:", analytics);
} catch (analyticsError) {
  console.error(
    "🔥 ANALYTICS GENERATION ERROR:",
    analyticsError
  );

  analytics = {
    overallScore: 0,
    technicalScore: 0,
    communicationScore: 0,
    confidenceScore: 0,
    problemSolvingScore: 0,
    strengths: [],
    improvements: [
      "Not enough interview data was available for a complete evaluation.",
    ],
    feedback:
      "The interview ended before enough reliable information was available to generate a complete evaluation.",
  };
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

      const analytics = await prisma.interviewAnalytics.findUnique({
        where: {
          interviewId: id,
        },
      });

      if (!analytics) {
        return res.status(404).json({
          success: false,
          message: "Analytics not found for this interview.",
        });
      }

      const questionCount = await prisma.message.count({
  where: {
    interviewId: id,
    type: MessageType.Assistant,
  },
});

const date = interview.createdAt;

const duration = interview.duration;

console.log("========== ANALYTICS GET ==========");
console.log("Interview ID:", id);
console.log("Duration from DATABASE:", interview.duration);
console.log("Duration being SENT:", duration);
console.log("Question count:", questionCount);
console.log("===================================");

return res.json({
  success: true,

  analytics: {
    ...analytics,
    createdAt: interview.createdAt,
  },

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

app.get(
  "/api/v1/interviews/analytics",
  authenticate,
  async (req: AuthRequest, res) => {
    try {
      const analytics = await prisma.interviewAnalytics.findMany({
        where: {
          interview: {
            userId: req.userId,
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return res.json({
        success: true,
        analytics,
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
      const interviews = await prisma.interview.findMany({
        where: {
          userId: req.userId,
        },
        orderBy: {
          id: "desc",
        },
        include: {
          analytics: true,
        },
      });

      return res.json({
        success: true,
        interviews,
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
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const result = await loginUser(email, password);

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
app.use((req, res) => {
  console.log("❌ UNMATCHED ROUTE:", req.method, req.url);

  res.status(404).json({
    success: false,
    message: "Route not found",
    method: req.method,
    url: req.url,
  });
});

app.listen(3001, () => {
  console.log("Server running on port 3001");
});