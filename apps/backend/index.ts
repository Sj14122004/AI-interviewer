import express from "express";
import cors from "cors";
import multer from "multer";
import "dotenv/config";
import { prisma } from "./db"; 
import { preInterviewBody } from "./type";
import { getGithubData } from "./github"; // adjust if your file name is different
import { readPdf } from "./pdfReader";    // adjust if your file name is different
import { transcribeAudio } from "./whisper";
import { generateInterviewQuestion } from "./gemini";
import type { InterviewContext } from "./memoryInterview"; // Imports interview context type
import { MessageType } from "./generated/prisma/client";
import { getNextStage } from "./interviewStage"; // Stage transition helper
import { generateSpeech } from "./kokoro";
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

      if (req.file) {
        resumeText = await readPdf(req.file.path);

        
       
      }

      const githubData = await getGithubData(data.github);

      const interview = await prisma.interview.create({
        data: {
           githubMetadata: githubData,
           resumeText: resumeText,
           status: "Pre"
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
       if(!interviewId) {
        return res.status(400).json({
          success: false,
          message: "Interview ID is required",
        })
      }
     
      const interview = await prisma.interview.findUnique({
        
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
     
      const transcript = await transcribeAudio(req.file.path);
      const messages = await prisma.message.findMany({ // Reads previous messages

  where: {
    interviewId: interviewId,
  },

 

});
  
      const context: InterviewContext = {
        role: "Full Stack Developer",
        experience: "Fresher",
        stage: interview.stage ?? "Introduction",
        previousQuestion: interview.previousQuestion ?? "Please introduce yourself.",
        previousAnswer: transcript.text,
        history: messages.map(
          (msg) => `${msg.type}: ${msg.message}`
        ),
        resumeText: interview.resumeText,
      };

      
      let question = "";
      let audio: Buffer | null = null;
      try{
        // question = (await generateInterviewQuestion(context)) ?? "";TODO change the linke when gemini start working
        question = "Tell me about yourself.";
        audio = await generateSpeech(question);
        

      } catch (error){
       console.error("Gemini Error:", error);

       return res.status(503).json({
        success: false,
        message: "AI service is temporarily unavailable.Please try again later"
       });
      }
      await prisma.interview.update({
        
        where: {
          id: interviewId,
        },

        data: {
          previousQuestion: question ,

          previousAnswer: transcript.text,

          stage: "Technical",
        },
      });
      await prisma.message.createMany({ // Saves both messages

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

      context.previousQuestion = question;
      
      context.stage = "Technical";
      return res.json({
        success: true,
        transcript,
        question,
         audioGenerated: !!audio,
        context,
      });
      
    
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        success: false,
        message: "Transcription failed",
      });

    }
  }
);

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

    const audio = await generateSpeech(text);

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

app.listen(3001, () => {
  console.log("Server running on port 3001");
});