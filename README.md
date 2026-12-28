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

The project uses the Claude API (Claude Opus 5.5 by default) for generating interview questions and evaluating interview performance.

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
Claude API (Anthropic)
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
Claude API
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
Claude API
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

## Installation

Run `bun install` in the project root. Run it again if you move the project folder.

Copy `apps/backend/.env.example` to `apps/backend/.env` and fill it in. Every
setting is explained there. For running on your own computer these are enough:

```
PORT=3001
NODE_ENV=development
DATABASE_URL=postgres://postgres:postgres@localhost:5432/mercor
JWT_SECRET=a_long_random_string
ANTHROPIC_API_KEY=your_claude_api_key
WHISPER_URL=http://localhost:8000
KOKORO_URL=http://localhost:8880
```

The website needs no settings. On localhost it talks to the backend at
http://localhost:3001; anywhere else it uses `/api` on its own address.

Create or update the database tables. Do this again after pulling new changes:

```
cd apps/backend
bunx prisma migrate deploy
bunx prisma generate
```

## Broken Code Round

After the resume questions, the interviewer shows a piece of the candidate's own
public GitHub code with one line changed, and asks them to find the bug. Claude picks
the line. `apps/backend/codeRound.ts` checks it against the real file and only ever
reads the repository. A file is used once per person. Candidates with no suitable
code get two GitHub questions instead.

## Welcome on the landing page

The robot's spoken welcome is `apps/backend/media/welcome.mp3`. The backend saves it
to the database when it starts. To change it, replace the file and restart the
backend. It plays each time the website loads. Browsers block sound until the visitor clicks or presses a
key, so when needed the robot keeps working at its laptop until they do.

## Interview screen rules

The interview opens only when the microphone, camera and full screen are on. Leaving
full screen, minimising or switching tabs shows a warning, and the interview ends after
30 seconds unless the candidate comes back (`LeftScreenWarning.tsx`).

## Google login

1. Open https://console.cloud.google.com/apis/credentials and create or pick a project.
2. Set up the consent screen if Google asks for it.
3. Choose Create credentials, OAuth client ID, Web application.
4. Under Authorized JavaScript origins, add `http://localhost` and `http://localhost:3000`.
   Add your real website address too when you publish it.
5. Copy the client ID to `GOOGLE_CLIENT_ID` in `apps/backend/.env` and restart the backend.

No client secret is needed. Someone who already has a password account enters that
password once, and then both ways of logging in open the same account.

## Running

Start PostgreSQL and Docker Desktop, then:

```
docker start ai-interviewer-whisper ai-interviewer-kokoro

cd apps/backend
bun run index.ts

cd apps/Frontend
bun run dev
```

Open http://localhost:3000.

### Tests

In `apps/backend`, `bun test` runs the unit tests. To run the database tests too,
point `TEST_DATABASE_URL` at an empty database you don't mind losing (never the
live one), apply the tables with `DATABASE_URL=$TEST_DATABASE_URL bunx prisma migrate deploy`,
then run `bun test` again.

## Deploying

Everything deploys to one Vercel project, described in `vercel.json` at the project root:

- `website`: the React app
- `backend`: the API (`apps/backend/Dockerfile`), reachable at `/api`
- `whisper` and `kokoro`: the voice services, private, reachable only from the backend

The database comes from Neon, added in the Vercel project under Storage, which sets
`DATABASE_URL`. Database tables are updated during each build, so a deploy changes the
live database: check new files in `apps/backend/prisma/migrations` first.

Settings for the backend, in the Vercel project settings:

| Setting | Needed | What it does |
| --- | --- | --- |
| `JWT_SECRET` | Yes | Signs sessions. A long random string; changing it signs everyone out. |
| `ANTHROPIC_API_KEY` | Yes | Writes the questions and the feedback. |
| `PORT` | Yes | `8080` on Vercel. |
| `APP_URL` | Recommended | The website's address, used in emailed links. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Recommended | Sends password-reset and confirmation emails through Resend. `EMAIL_FROM` must use a domain confirmed in Resend. Without them, password reset by email is off and accounts aren't asked to confirm their email. |
| `GITHUB_TOKEN` | Recommended | Raises GitHub's limit from 60 to 5,000 requests an hour. A token with no scopes is enough. |
| `GOOGLE_CLIENT_ID` | Optional | Turns on Continue with Google. |
| `SENTRY_DSN` | Optional | Sends server and browser errors to Sentry. |
| `REDIS_URL` | Optional | Shares rate limits and caches between copies of the backend (for example Upstash). Without it each copy keeps its own. |
| `METRICS_TOKEN` | Optional | Turns on `/api/v1/metrics`. |

The website's address for search engines and link previews is set at build time with
`SITE_URL` (default https://ai-interviewer-sepia-five.vercel.app). Change it in the
website's build settings if you move to your own domain.

## Security

- Sessions live in an HttpOnly cookie, so page scripts can't read them. Signing out or
  changing the password ends every session on every device.
- Passwords are stored with Argon2id. Five wrong passwords lock an email for 15 minutes.
- Requests that change something must come from the website itself.
- Every request body is checked before use. Resumes must be real PDFs up to 5 MB;
  recordings up to 15 MB. Uploaded files are deleted once the request ends.
- Pages are served with a Content Security Policy and the usual security headers
  (`vercel.json`); the API sets its own.
- Logs never include passwords, tokens, cookies, emails, transcripts or resumes.

To report a security problem, email the address under Author rather than opening a
public issue.

## Operations

- **Health.** `/api/v1/health` answers while the server runs; `/api/v1/health/ready`
  also checks the database.
- **Metrics.** `/api/v1/metrics` with `Authorization: Bearer <METRICS_TOKEN>` shows
  request counts, response times and which outside services are failing.
- **Logs.** One JSON line per event, each with the request's id. The same id is sent
  back in the `X-Request-Id` header, so a user's report can be matched to the log.
  Read them in the Vercel project under Logs.
- **Errors.** With `SENTRY_DSN` set, server errors and browser errors go to Sentry.
  Browser errors are also logged as "browser error".
- **When a service is down.** Calls to Claude, Whisper, Kokoro, GitHub and Resend have
  time limits, and after five failures in a row the backend stops calling that service
  for 30 seconds and tells the user to try again shortly.
- **Emails** are sent from a job queue in the database, retried with growing waits.
- **Backups.** Neon keeps its own restore history. For a copy you hold yourself, in
  `apps/backend`:

  ```
  bun run db:backup                                  # writes backups/<time>.dump
  bun run db:restore backups/<file>.dump <empty-database-url>
  bun run db:verify <source-url> <restored-url>      # compares row counts
  ```

  A restore only writes to an empty database you name, never to `DATABASE_URL`.
  Practise a restore now and then, so you know it works.

### GitHub Actions

The workflows in `.github/workflows` run on GitHub once the code is pushed:

| Workflow | When | Needs |
| --- | --- | --- |
| `ci.yml` | Every push and pull request | Nothing. Checks types, migrations and tests, builds the website, and checks packages for known problems. |
| `deploy.yml` | Pushes to `main`, after the checks pass | Secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. Checks the new deployment answers, and rolls back if it doesn't. |
| `uptime.yml` | Every 15 minutes | Variable `UPTIME_URL` (the website's address). Fails, and so emails you, when the site is down. |
| `backup.yml` | Every day | Secrets `BACKUP_DATABASE_URL` and `BACKUP_PASSPHRASE`. Keeps an encrypted backup for 14 days. |

If Vercel already deploys every push through its Git connection, leave the deploy
secrets unset so the same commit isn't deployed twice.

## API

`apps/backend/openapi.yaml` describes every route, what it takes and what it returns.
Open it in any OpenAPI viewer, for example by pasting it into https://editor.swagger.io.

## Landing page

- **How-to video:** replace `apps/backend/media/demo.mp4` and restart the backend, which
  saves it to the database. Browsers keep a copy and only download it again when it
  changes. Captions are in `apps/Frontend/src/assets/demo.vtt`.
- **Social links:** edit `apps/Frontend/src/lib/links.ts`. Empty links are hidden in production.
- **Reviews:** written from the results page by people with a scored interview. The
  landing page shows the six newest.

## Training the interviewer

Edit `apps/backend/training/interview-guide.md` and restart the backend. The guide is
sent to Claude with every question, so it controls the style, topics and difficulty.

The interviewer also learns from each candidate's history: it avoids questions from
their last five interviews and practises the weak areas found in their last three.

## Author

**Shivam Joshi**, who designed and built AI Interviewer.

- GitHub: [github.com/Sj14122004](https://github.com/Sj14122004)
- LinkedIn: [linkedin.com/in/shivam-joshi-35a657401](https://www.linkedin.com/in/shivam-joshi-35a657401/)
- Email: [joshishivam2004@gmail.com](mailto:joshishivam2004@gmail.com)

Questions, bugs and ideas are welcome by email or as a GitHub issue.
