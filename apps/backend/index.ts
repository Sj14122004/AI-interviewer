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
const app = express();

const upload = multer({
  dest: "uploads/",
});

app.use(cors());
app.use(express.json());

app.post(
  "/api/v1/pre-interview",
  upload.single("resume"),
  async (req, res) => {
    try {
      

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

      const interview = await prisma.interview.create({

    data: {

        candidateName,

        githubMetadata: githubData,

        resumeText,

        status: "Pre",

    }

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
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Audio file is required",
        });
      }
      const interviewId = req.body.interviewId; // Reads interview ID
    //TODO console.log("Interview ID in transcribe:", interviewId);
        const interview = await prisma.interview.findUnique({
        where: {
          id: interviewId,
        },
      });

      if (!interview || !interview.isActive) {
        return res.status(200).json({
          success: false,
          stopped: true,
          message: "Interview has been stopped.",
        });
      }

     
      const messages = await prisma.message.findMany({
  where: {
    interviewId,
  },
});
console.log("Messages found:", messages.length);
console.log(messages);
      if(!interviewId) {
        return res.status(400).json({
          success: false,
          message: "Interview ID is required",
        })
      }
     
      const activeInterview = await prisma.interview.findUnique({
        
        where:{
          id: interviewId,

        },
      });
      
      if(!interview) {
        return res.status(404).json({
          success: false,
          message: "Interview not found",
        });
      }
      let questionCount = interview?.stageQuestionCount ?? 0;
     
      const transcript = await transcribeAudio(req.file.path);

const answer = transcript.text.trim().toLowerCase();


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
    audioGenerated: true,
  });

}

const skipped =
  answer.includes("don't know") ||
  answer.includes("dont know") ||
  answer.includes("no idea") ||
  answer.includes("skip") ||
  answer.includes("next question") ||
  answer.includes("can't answer") ||
  answer.includes("repeat") ||
  answer.includes("repeat the question") ||
  answer.includes("say the question again") ||
  answer.includes("ask the question again") ||
  answer.includes("could you repeat") ||
  answer.includes("can you repeat");




  
let nextStage = interview.stage ?? "Introduction";

let question = "";
let audio: Buffer | null = null;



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

    if (!skipped) {
      questionCount++;
    }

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

      resumeText: interview.resumeText,
    };

    question =
      (await generateInterviewQuestion(context)) ?? "";

    question = question
      .replace(/\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    audio = await generateSpeech(question);
  }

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

  return res.json({
    success: true,
    transcript,
    question,
    audioGenerated: !!audio,
  });

} catch (error) {

  console.error("Transcription failed:", error);

  return res.status(500).json({
    success: false,
    message: "Transcription failed",
  });

}
});
// 👇 PASTE HERE
app.post("/api/v1/speak", async (req, res) => {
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
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate speech",
    });
  }
});
app.post("/api/v1/interview/start", async (req, res) => {
  try {
    const { interviewId } = req.body;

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
    if (!interview.isActive) {
  return res.status(400).json({
    success: false,
    stopped: true,
    message: "Interview has already been stopped.",
  });
}
    const context: InterviewContext = {
      candidateName: interview.candidateName ?? "",

      role: "Full Stack Developer",
      experience: "Fresher",
      stage: interview.stage ?? "Introduction",
      previousQuestion: "",
      previousAnswer: "",
      history: [],
      resumeText: interview.resumeText,
    };

    let question: string;

if (!interview.previousQuestion) {
  question = `Hello ${interview.candidateName ?? "there"}, welcome to the interview! It's great to have you here. How are you doing today?`;
} else {
  question = await generateInterviewQuestion(context);
}

const audio = await generateSpeech(question);

await prisma.interview.update({
  where: {
    id: interviewId,
  },
  data: {
    previousQuestion: question,
  },
});

await prisma.message.create({
  data: {
    interviewId,
    message: question,
    type: MessageType.Assistant,
  },
});

return res.json({
  success: true,
  question,
  audioGenerated: !!audio,
});

  } catch (err) {
    console.error(err);

    return res.status(500).json({
      success: false,
      message: "Failed to start interview",
    });
  }
});

//TODO this is code for to stop the interview if we enter into  the previous page
app.post("/api/v1/interview/stop", async (req, res) => {
  console.log("STOP endpoint called");
  console.log(req.body);
    try {
            const { interviewId } = req.body || {};

    if (!interviewId) {
      return res.status(400).json({
        success: false,
        message: "Interview ID is required",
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
    },
});

if (questionsAnswered === 0) {
    return res.json({
        success: true,
        completed: false,
        questionsAnswered: 0,
        message: "Interview ended before answering any questions.",
    });
}

const conversationMessages = await prisma.message.findMany({
    where: {
        interviewId,
    },
    orderBy: {
        id: "asc",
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

const analytics = await generateInterviewAnalytics(conversation);

console.log(analytics);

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
    message: "Interview stopped successfully.",
});

    } catch (err) {
        console.error(err);

        res.status(500).json({
            success: false,
            message: "Failed to stop interview",
        });
    }
});

app.get("/api/v1/interview/:id/analytics", async (req, res) => {
  try {
    const { id } = req.params;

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

    return res.json({
      success: true,
      analytics,
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch analytics.",
    });
  }
});

app.get("/api/v1/interviews/analytics", async (req, res) => {
  try {
    const analytics = await prisma.interviewAnalytics.findMany({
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
});


app.get("/api/v1/interview/:id/conversation", async (req, res) => {
  try {
    const { id } = req.params;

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
});

app.get("/api/v1/interviews/history", async (req, res) => {
  try {
    const interviews = await prisma.interview.findMany({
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
});


app.listen(3001, () => {
  console.log("Server running on port 3001");
});