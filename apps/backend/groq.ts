import type { InterviewContext } from "./memoryInterview";
import Groq from "groq-sdk";

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY!,
});

// =====================================================
// GENERATE INTERVIEW QUESTION
// =====================================================

export async function generateInterviewQuestion(
  context: InterviewContext
) {
  const prompt = `
You are a professional AI software engineering interviewer.

Your job is to conduct a natural, structured interview for a
${context.role} candidate.

Candidate:
${context.candidateName}

Experience:
${context.experience}

CURRENT STAGE:
${context.stage}

PREVIOUS QUESTION:
${context.previousQuestion}

LATEST CANDIDATE ANSWER:
${context.previousAnswer}

RECENT CONVERSATION:
${context.history.slice(-12).join("\n")}

RESUME INFORMATION:
${context.resumeText}

1. Ask EXACTLY ONE question.

2. Never repeat a question that has already been asked.

3. NEVER repeat the same TOPIC after it has already been sufficiently
   discussed.

For example, if you already asked about:

- database handling
- authentication
- authorization

do NOT ask another question about those same topics.

4. Before generating a question, mentally identify:

- what topics have already been discussed
- what the candidate has already explained
- what topics remain unexplored

5. Prefer an UNEXPLORED topic over another question about an already
   discussed topic.

6. A follow-up question is allowed ONLY when the candidate's previous
   answer introduces a new detail that genuinely deserves deeper
   investigation.

7. If the candidate says:

"I don't know"
"I don't have experience"
"I'm not sure"
"I don't know the answer"

treat that as a VALID answer.

DO NOT ask the same question again.

Move to a different relevant topic.

8. If the candidate gives an unrelated answer, random words, silence,
   or microphone noise, rephrase the previous question once.

9. Never go backward to a completed interview stage.

10. Never ask an Introduction question after Introduction is completed.

11. Never answer your own question.

12. Never mention interview stages in the question.

13. Never ask multiple questions in one response.

The interview should progressively explore different areas.

Do NOT generate a fixed list of questions.

Choose the next question dynamically based on the conversation.

Preferred progression:

INTRODUCTION
→ Resume/Projects
→ Project Implementation
→ Technical Decisions
→ GitHub
→ Technical Concepts
→ Problem Solving
→ HR
→ Feedback

Within each stage, avoid repeating topics.

The purpose of Introduction is ONLY to get the candidate's introduction.

Ask about:

- background
- education
- experience
- skills
- Full Stack Developer experience

Once the candidate gives a meaningful introduction,
DO NOT ask for another introduction.

Do not ask Resume, GitHub, Technical, or HR questions
during the Introduction stage.

Use the resume and candidate's answers.

Possible areas:

- Projects
- Skills
- Internship
- Work experience
- Technologies
- Achievements

Choose ONE topic.

For projects, prefer natural progression:

Project overview
→ architecture
→ implementation
→ challenge
→ technical decision

Do not ask the same project question repeatedly.

If the candidate already explained a project's database,
do not ask another database question unless the candidate
introduced a new database-related detail.

Ask about GitHub/project experience.

Possible areas:

- repository structure
- architecture
- implementation
- code organization
- debugging
- challenges
- technologies
- collaboration

Do not repeat topics already covered during Resume.

Ask technical questions related to:

- JavaScript
- React
- Node.js
- APIs
- SQL
- databases
- Git
- programming fundamentals
- problem solving

IMPORTANT:

Do not repeatedly ask about the same technology.

BAD:

Database → Database → Database

BAD:

Authentication → Authentication → Authentication

GOOD:

JavaScript → React → Node.js → APIs → SQL → Problem Solving

Increase difficulty gradually.

Use the candidate's previous answers when choosing
technical questions.

Ask ONE professional HR question at a time.

Possible topics:

- teamwork
- leadership
- conflict
- motivation
- career goals
- strengths
- weaknesses
- challenges

Do not ask multiple HR questions in one response.

When the current stage is Feedback:

Do NOT ask another interview question.

Instead provide the final interview feedback based on
the complete interview conversation.

Include:

- Overall performance
- Strengths
- Weaknesses
- Areas for improvement
- Final score out of 100

Before producing the question, internally perform these steps.

STEP 1:
Look at the previous question and latest answer.

STEP 2:
Look through the recent conversation and identify topics
already discussed.

STEP 3:
Create an internal list of topics that have already been covered.

STEP 4:
Find a relevant topic that has NOT been covered.

STEP 5:
Generate ONE question about that new topic.

STEP 6:
Check internally:

"Have I already asked this question?"

"Have I already asked about this topic?"

If YES:
choose another topic.

If NO:
output the question.

Return ONLY the actual interview question.

Do NOT output:

- reasoning
- analysis
- stage names
- explanations
- "Question:"
- bullet points
- multiple questions
- "Let's move to..."
- "Based on your previous answer..."
- "Since we are..."
- "I would like to ask..."
- candidate evaluation

GOOD:

"How did you structure the API communication between your React frontend and Node.js backend?"

BAD:

"Since we are discussing your project, I would like to ask:
How did you structure the API communication between your React
frontend and Node.js backend?"

FINAL INSTRUCTION:

Use the conversation history to avoid repeating questions AND topics.

Prefer a new, relevant topic whenever possible.

Output ONLY ONE interview question.
`;

  const response = await client.chat.completions.create({
    model: "llama-3.1-8b-instant",

    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],

    temperature: 0.4,
    max_tokens: 100,
  });

  let question =
    response.choices?.[0]?.message?.content?.trim() ?? "";

  if (!question) {
    throw new Error("Groq returned an empty interview question.");
  }

  question = question
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return question;
};


// =====================================================
// GENERATE INTERVIEW ANALYTICS
// =====================================================

export async function generateInterviewAnalytics(
  conversation: string
) {
  const prompt = `
You are a strict senior software engineering interviewer.

Evaluate the candidate ONLY from the interview conversation below.

Return ONLY valid JSON.

Required format:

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

SCORING:

Technical:

- Accuracy
- Technical knowledge
- Depth
- Coding concepts

Communication:

- Clarity
- Structure
- Fluency

Confidence:

- Confidence
- Hesitation
- Ability to explain

Problem Solving:

- Logical thinking
- Analytical ability
- Approach

RULES:

- Every score MUST be an integer from 0 to 100.
- Do not give everyone high scores.
- Scores must reflect the actual interview.
- Strengths must come from the candidate's answers.
- Improvements must come from weaknesses shown during the interview.
- Feedback must contain 3-5 sentences.
- Do not use markdown.
- Do not return code fences.
- Return ONLY JSON.

INTERVIEW:

${conversation}
`;

  const response = await client.chat.completions.create({
    model: "llama-3.1-8b-instant",

    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],

    temperature: 0.3,
    max_tokens: 500,
  });

  const content =
    response.choices?.[0]?.message?.content?.trim();

  if (!content) {
    throw new Error("Groq returned an empty analytics response.");
  }

  try {
    return JSON.parse(content);
  } catch (error) {
    console.error(
      "Invalid JSON returned by Groq:",
      content
    );

    throw error;
  }
}