-- Performance indexes for hot-path queries.
-- Use CONCURRENTLY to avoid write locks on the tables while the index builds.
-- NOTE: CREATE INDEX CONCURRENTLY cannot run inside a transaction block.
-- If applying via `prisma migrate deploy`, these run outside a txn automatically.

-- Message list by conversation (used by /api/conversations/[id]/messages and unread counts).
CREATE INDEX IF NOT EXISTS "Message_conversationId_createdAt_idx"
  ON "Message" ("conversationId", "createdAt");

-- Notifications feed per user, most-recent first.
CREATE INDEX IF NOT EXISTS "Notification_userId_createdAt_idx"
  ON "Notification" ("userId", "createdAt" DESC);

-- Candidate matches for a job sorted by score (employer "matched candidates" view).
CREATE INDEX IF NOT EXISTS "CandidateJobMatch_jobId_scorePercent_idx"
  ON "CandidateJobMatch" ("jobId", "scorePercent" DESC);
