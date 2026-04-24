-- Support chat: single thread per user, messages with optional JSON
-- attachments metadata. Operator replies flagged with `fromOperator=true`.

CREATE TABLE "SupportThread" (
  "id"                 TEXT NOT NULL,
  "userId"             TEXT NOT NULL,
  "userLastReadAt"     TIMESTAMP(3),
  "operatorLastReadAt" TIMESTAMP(3),
  "lastMessageAt"      TIMESTAMP(3),
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"          TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SupportThread_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SupportThread_userId_key" ON "SupportThread"("userId");
CREATE INDEX "SupportThread_lastMessageAt_idx" ON "SupportThread"("lastMessageAt" DESC);

ALTER TABLE "SupportThread"
  ADD CONSTRAINT "SupportThread_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "SupportMessage" (
  "id"           TEXT NOT NULL,
  "threadId"     TEXT NOT NULL,
  "senderId"     TEXT NOT NULL,
  "fromOperator" BOOLEAN NOT NULL DEFAULT false,
  "body"         TEXT NOT NULL,
  "attachments"  JSONB,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SupportMessage_threadId_createdAt_idx" ON "SupportMessage"("threadId", "createdAt");

ALTER TABLE "SupportMessage"
  ADD CONSTRAINT "SupportMessage_threadId_fkey"
  FOREIGN KEY ("threadId") REFERENCES "SupportThread"("id") ON DELETE CASCADE;

ALTER TABLE "SupportMessage"
  ADD CONSTRAINT "SupportMessage_senderId_fkey"
  FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE;
