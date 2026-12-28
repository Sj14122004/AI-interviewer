-- Indexes for the lists the app reads most: a user's interviews, newest
-- first, and the messages of one interview, in order.

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Interview_userId_createdAt_idx" ON "Interview"("userId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Message_interviewId_createdAt_idx" ON "Message"("interviewId", "createdAt");
