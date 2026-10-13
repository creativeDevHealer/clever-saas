-- Apply-reminder feature: employers can broadcast "you haven't applied yet"
-- reminders to matching candidates, and get a one-time nudge 48h after a
-- job goes live if they haven't used it. Idempotent — safe to re-run.

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'APPLY_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'APPLY_REMINDER_NUDGE';

-- AlterTable
ALTER TABLE "JobPosting" ADD COLUMN IF NOT EXISTS "applyReminderNudgedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE IF NOT EXISTS "CandidateJobApplyHistory" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "firstAppliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateJobApplyHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "CandidateJobApplyHistory_candidateId_jobId_key" ON "CandidateJobApplyHistory"("candidateId", "jobId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CandidateJobApplyHistory_jobId_idx" ON "CandidateJobApplyHistory"("jobId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "CandidateJobApplyHistory" ADD CONSTRAINT "CandidateJobApplyHistory_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "CandidateJobApplyHistory" ADD CONSTRAINT "CandidateJobApplyHistory_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Backfill: every currently-existing application counts as "applied".
-- Applications withdrawn before this migration were hard-deleted and
-- cannot be recovered.
INSERT INTO "CandidateJobApplyHistory" ("id", "candidateId", "jobId", "firstAppliedAt")
SELECT 'cjah_' || "id", "candidateId", "jobId", "createdAt"
FROM "Application"
ON CONFLICT ("candidateId", "jobId") DO NOTHING;

-- CreateTable
CREATE TABLE IF NOT EXISTS "JobApplyReminderSend" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "sentById" TEXT,
    "sequence" INTEGER NOT NULL,
    "isFree" BOOLEAN NOT NULL DEFAULT true,
    "recipientCount" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobApplyReminderSend_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "JobApplyReminderSend_jobId_sequence_key" ON "JobApplyReminderSend"("jobId", "sequence");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "JobApplyReminderSend_jobId_sentAt_idx" ON "JobApplyReminderSend"("jobId", "sentAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "JobApplyReminderSend_employerId_idx" ON "JobApplyReminderSend"("employerId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "JobApplyReminderSend" ADD CONSTRAINT "JobApplyReminderSend_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "JobApplyReminderSend" ADD CONSTRAINT "JobApplyReminderSend_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Existing jobs that have been live for more than 48h already should not
-- receive a retroactive nudge the first time the cron runs.
UPDATE "JobPosting"
SET "applyReminderNudgedAt" = CURRENT_TIMESTAMP
WHERE "applyReminderNudgedAt" IS NULL
  AND "publishedAt" IS NOT NULL
  AND "publishedAt" < CURRENT_TIMESTAMP - INTERVAL '72 hours';
