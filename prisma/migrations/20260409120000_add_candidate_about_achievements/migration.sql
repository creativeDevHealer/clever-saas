-- AlterTable
ALTER TABLE "CandidateProfile"
ADD COLUMN IF NOT EXISTS "about" TEXT,
ADD COLUMN IF NOT EXISTS "achievements" TEXT;
