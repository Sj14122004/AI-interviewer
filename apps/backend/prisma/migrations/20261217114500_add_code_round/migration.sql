-- CreateTable
CREATE TABLE "CodeRound" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "repo" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "startLine" INTEGER NOT NULL,
    "lines" JSONB NOT NULL,
    "bugLine" INTEGER NOT NULL,
    "originalLine" TEXT NOT NULL,
    "brokenLine" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "hint" TEXT NOT NULL,
    "shownAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "foundBug" BOOLEAN NOT NULL DEFAULT false,
    "fixedBug" BOOLEAN NOT NULL DEFAULT false,
    "seconds" INTEGER,
    "verdict" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodeRound_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CodeRound_interviewId_key" ON "CodeRound"("interviewId");

-- AddForeignKey
ALTER TABLE "CodeRound" ADD CONSTRAINT "CodeRound_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

