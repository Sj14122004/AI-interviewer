# Build from the project root: docker build -f apps/backend/Dockerfile .
FROM oven/bun:1.3.14-slim

WORKDIR /app

COPY package.json bun.lock ./
COPY apps/Frontend/package.json apps/Frontend/
COPY apps/backend/package.json apps/backend/
COPY packages packages
RUN bun install --frozen-lockfile --filter backend

COPY apps/backend apps/backend
WORKDIR /app/apps/backend

# Downloads the resume search model now, so the server starts without it.
RUN bun -e 'import { generateEmbedding } from "./Embedding"; console.log((await generateEmbedding("hello")).length); process.exit(0)'

ENV NODE_ENV=production UPLOAD_DIR=/tmp/uploads TRUST_PROXY=vercel
EXPOSE 3001

CMD ["bun", "run", "index.ts"]
