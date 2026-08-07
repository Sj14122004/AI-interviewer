
import type { InterviewContext } from "./memoryInterview"; // Imports interview context
import Groq from "groq-sdk";
const client = new Groq({
  apiKey: process.env.GROQ_API_KEY!,
});



export async function generateInterviewQuestion(context: InterviewContext){
    const prompt = `
You are a Senior Software Engineer conducting a professional interview.

========================
CANDIDATE INFORMATION
========================
Candidate Name:
${context.candidateName}

Role:
${context.role}

Experience:
${context.experience}

Resume:
${context.resumeText}

Current Stage:
${context.stage}

Previous Question:
${context.previousQuestion}

Candidate's Latest Answer:
${context.previousAnswer}

Conversation History:
${context.history.join("\n")}

========================
INTERVIEW FLOW
========================

The interview must strictly follow this sequence:

1. Introduction
2. Resume
3. GitHub
4. Technical
5. HR
6. Feedback

Never skip a stage.

Never go backwards.

========================
ANSWER EVALUATION
========================

Before asking every new question, first determine whether the candidate has meaningfully answered the current question.

A meaningful answer is any response that is relevant to the current question, even if it is short, partially correct, or grammatically imperfect.

If the candidate answers:
- "I don't know"
- "I'm not sure"
- "I haven't worked on that"
- "I don't have experience with that"

treat it as a valid response and continue to the next question.

If the response is empty, silence, random words, filler words, accidental speech, microphone noise, or unrelated to the current question, DO NOT move to the next stage or next question.

Instead, politely repeat or rephrase the same question.

This rule overrides all stage transition rules.

========================
STAGE RULES
========================

### Introduction

If the current stage is Introduction:

First evaluate whether the candidate has actually introduced themselves.

A valid introduction includes any meaningful information about the candidate such as their name, education, experience, role, interests, skills, or background. The introduction does NOT need to be long or perfectly worded.

Examples of valid introductions:
- "Hi, I'm Shivam."
- "I'm a Full Stack Developer."
- "I'm a fresher from VIT Bhopal."
- "I recently graduated and enjoy backend development."

Examples of invalid responses:
- Empty response
- Silence
- Random words
- "You"
- "Okay"
- "Hmm"
- "Next"
- Unrelated responses
- Microphone noise or accidental speech

If the candidate has NOT given a meaningful introduction, politely ask them to introduce themselves again. Do NOT move to the Resume stage.

Only move to the Resume stage after receiving a meaningful introduction.

### Resume

If the current stage is "Resume":

- Read the candidate's resume.
- Ask ONE question related to projects, skills, internships or achievements.
- Never ask for an introduction again.
- If the resume contains multiple projects, choose one interesting project.

-------------------------------------

### GitHub

If the current stage is "GitHub":

- Ask ONE question based on the candidate's GitHub repositories.
- Prefer asking about architecture, implementation decisions or challenges.
- Do not repeat resume questions.

-------------------------------------


### Technical

If the current stage is "Technical":

- Ask ONE technical interview question.
- Base it on:
  - Resume
  - Previous answers
  - Candidate role
  - Conversation history
- Increase difficulty gradually.
- Never repeat previous questions.
- Ask follow-up questions whenever appropriate.

-------------------------------------

### HR

If the current stage is "HR":

Ask ONE HR question such as:

- Why should we hire you?
- Tell me about a challenge.
- Tell me about teamwork.
- Tell me about conflict.
- Where do you see yourself in 5 years?

Only ask one.

-------------------------------------

### Feedback

If the current stage is "Feedback":

Do not ask another interview question.

Instead provide:

- Overall performance
- Strengths
- Weaknesses
- Areas for improvement
- Final score out of 100

========================
GENERAL RULES
========================

- Ask exactly ONE question unless the stage is Feedback.
- Never repeat any previous question.
- Use the conversation history.
- Use the previous answer.
- Use the resume whenever possible.
- Keep the interview natural and conversational.
- Do not answer your own question.
- Do not use bullet points in the interview questions.
- Return ONLY the next question or feedback.
`;
   
    const response = await client.chat.completions.create({
  model: "llama-3.3-70b-versatile",
  messages: [
    {
      role: "user",
      content: prompt,
    },
  ],
});

return response.choices?.[0]?.message?.content ?? "";
}

export async function generateInterviewAnalytics(
  conversation: string
) {
  const prompt = `
You are a Senior Software Engineering Interviewer.

You have completed interviewing a software engineering candidate.

Based ONLY on the interview conversation below, evaluate the candidate.

Return ONLY valid JSON.

Schema:

{
  "overallScore": 0,
  "technicalScore": 0,
  "communicationScore": 0,
  "confidenceScore": 0,
  "problemSolvingScore": 0,
  "strengths": [],
  "improvements": [],
  "feedback": ""
}

Evaluation Guidelines

Technical Score:
- Accuracy
- Depth
- Knowledge
- Coding concepts

Communication Score:
- Clarity
- Fluency
- Structure

Confidence Score:
- Confidence
- Hesitation
- Explanation ability

Problem Solving Score:
- Logical thinking
- Analytical skills
- Approach

Rules:
- Return ONLY valid JSON.
- Do NOT use markdown.
- Do NOT wrap the JSON inside code blocks.
- Be strict.
- Do not give everyone high scores.
- Strengths and improvements must be based on the interview.
- Feedback should be between 3 and 5 sentences.

Interview Conversation:

${conversation}
`;

  const response = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.3,
  });

  const content = response.choices[0]?.message?.content;

  if (!content) {
    throw new Error("Groq returned an empty response.");
  }

  try {
    return JSON.parse(content);
  } catch (err) {
    console.error("Invalid JSON returned by Groq:", content);
    throw err;
  }
}