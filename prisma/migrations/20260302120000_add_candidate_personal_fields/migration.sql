-- AlterTable
ALTER TABLE "User" ADD COLUMN "firstName" TEXT,
ADD COLUMN "lastName" TEXT;

-- AlterTable
ALTER TABLE "CandidateProfile" ADD COLUMN "candidateExpectations" TEXT,
ADD COLUMN "introVideoUrl" TEXT,
ADD COLUMN "salesCallRecordingUrl" TEXT;
