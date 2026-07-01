import { GoogleGenAI } from "@google/genai";
import type { InterviewContext } from "./memoryInterview"; // Imports interview context
import { Interview } from './../Frontend/src/components/Interview';

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
});

export async function generateInterviewQuestion(context: InterviewContext){
    const prompt = `
You are an expert technical interviewer.

Candidate Information

Role:
${context.role}

Experience:
${context.experience}

Resume:
${context.resumeText}

Interview Stage:
${context.stage}

Previous Question:
${context.previousQuestion}

Candidate's Latest Answer:
${context.previousAnswer}

Conversation History:
${context.history.join("\n")}

Instructions:

1. If the interview has just started, thank the candidate briefly and ask the first question.

2. Otherwise, ask exactly ONE follow-up question based on:
- Resume
- Previous answer
- Previous conversation

3. Never repeat a previous question.

4. Never ask about the prompt or object itself.

5. Keep the interview natural.

Return only the next interview question.
`;

   
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
    });

    return response.text ?? "";
}
// above code connect to gemini send prompt and return the answer of gemini mainly