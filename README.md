AI Interviewer is a full-stack, AI-powered voice interview platform that simulates a real software engineering interview.

The platform allows a candidate to upload their resume and provide their GitHub profile before starting an interview. The system uses the candidate's background, resume, GitHub information, previous answers, and interview history to dynamically generate relevant interview questions.

Instead of simply displaying questions as text, the interviewer creates a voice-based conversation: the AI asks questions using text-to-speech, listens to the candidate through their microphone, converts the candidate's speech into text, analyzes the response, and generates the next question dynamically.

At the end of the interview, the system analyzes the complete conversation and provides an AI-generated performance evaluation, including technical skills, communication, confidence, problem-solving ability, strengths, areas for improvement, and an overall score.

Main Features
 Voice-Based Interview

The candidate interacts with the interviewer using their microphone instead of typing answers.

 Dynamic AI Questions

Questions are generated dynamically based on:

Candidate's resume
GitHub information
Previous questions
Previous answers
Interview history
Current interview stage

The system attempts to avoid repeatedly asking about the same questions or topics.

 Resume Analysis

Candidates can provide their resume before the interview. Resume information becomes part of the interview context so that the AI can ask questions relevant to the candidate's background.

 GitHub Integration

The candidate can provide a GitHub profile, allowing the system to retrieve GitHub-related information and use it as additional context during the interview.

 Speech-to-Text

Candidate responses are recorded through the browser microphone and sent to the Whisper service.

Voice → Audio → Whisper → Text
 Text-to-Speech

AI-generated questions are converted into speech using the Kokoro TTS service.

AI Question → Kokoro → Audio → Candidate
 AI Interview Engine

The project uses Groq's LLM infrastructure with OpenAI GPT-OSS 20B for generating interview questions and evaluating interview performance.

 Interview Analytics

After the interview, the system generates:

Overall score
Technical score
Communication score
Confidence score
Problem-solving score
Technical evidence
Communication evidence
Confidence evidence
Problem-solving evidence
Strengths
Improvements
Final feedback
 Authentication

The application includes user authentication using JWT-based authentication.

 Database
PostgreSQL is used to persist application data such as:

Users
Interviews
Messages
Resume information
Interview results
Analytics

Prisma is used as the database ORM.

 Containerized AI Services

The project uses Docker to run services such as:

PostgreSQL
Whisper
Kokoro
Backend

This keeps the heavier AI and infrastructure services isolated from the frontend.


 Technology Stack
Frontend
React
TypeScript
React Router
Tailwind CSS
Bun
Backend
Bun
Node.js
Express
TypeScript
JWT
Prisma
Database
PostgreSQL
Prisma ORM
AI & Voice
Groq
GPT-OSS 20B
Whisper
Kokoro TTS
Infrastructure
Docker
Docker Compose
Turborepo
Git/GitHub
 Interview Processing

When a candidate answers a question, the application performs a complete processing pipeline:

Browser Microphone
       ↓
MediaRecorder
       ↓
Audio Blob
       ↓
Backend /transcribe
       ↓
Whisper Service
       ↓
Transcript
       ↓
Interview Context
       ↓
Groq GPT-OSS 20B
       ↓
Next Interview Question
       ↓
Kokoro TTS
       ↓
Audio
       ↓
Browser

This creates a continuous voice conversation between the candidate and the AI interviewer.

 Analytics Flow

When the candidate finishes the interview:

Interview Conversation
        ↓
Candidate Answers
        ↓
Groq GPT-OSS 20B
        ↓
Performance Evaluation
        ↓
┌─────────────────────┐
│ Technical           │
│ Communication       │
│ Confidence          │
│ Problem Solving     │
│ Strengths           │
│ Improvements        │
│ Feedback            │
└─────────────────────┘
        ↓
Analytics Dashboard
 Why I Built This

The goal of this project is to build more than a simple chatbot.

I wanted to understand how a real AI-powered application works when multiple technologies have to communicate with each other:

Frontend → Backend → Database → Speech Recognition → LLM → Text-to-Speech → Frontend

The project gave me practical experience with:

Full-stack application architecture
AI integration
Voice processing
REST APIs
Database design
Authentication
Docker
Microservices
Asynchronous processing
Error handling
Deployment
Git/GitHub
Building and debugging a real end-to-end application
 Project Goal

The ultimate goal is to provide candidates with an interactive environment where they can practice software engineering interviews and receive objective feedback on their performance.

Instead of simply answering static questions, candidates can have a real-time voice conversation with an AI interviewer and receive detailed feedback after completing the interview.

installation guide

apps/frontend/  npm install

apps/backend/ npm install

frontend/.env 
VITE_BACKEND_URL=http://localhost:3001

backend/.ene 
PORT=3001
NODE_ENV=development

DATABASE_URL=postgres://postgres:postgres@localhost:5432/mercor

JWT_SECRET=your_jwt_secret

GITHUB_TOKEN=your_github_token

GROQ_API_KEY=your_groq_api_key

WHISPER_URL=http://localhost:8000

KOKORO_URL=http://localhost:8880
