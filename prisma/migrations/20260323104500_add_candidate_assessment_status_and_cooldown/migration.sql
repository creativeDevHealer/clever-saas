DO $$
BEGIN
  CREATE TYPE "CandidateAssessmentStatus" AS ENUM ('NOT_STARTED', 'PASSED', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "CandidateProfile"
ADD COLUMN IF NOT EXISTS "assessmentStatus" "CandidateAssessmentStatus" NOT NULL DEFAULT 'NOT_STARTED',
ADD COLUMN IF NOT EXISTS "assessmentFailedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "assessmentRetakeAvailableAt" TIMESTAMP(3);

ALTER TABLE "CandidateAssessment"
ADD COLUMN IF NOT EXISTS "status" "CandidateAssessmentStatus",
ADD COLUMN IF NOT EXISTS "failedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "retakeAvailableAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "CandidateAssessment"
SET "status" = 'PASSED'
WHERE "status" IS NULL;

ALTER TABLE "CandidateAssessment"
ALTER COLUMN "status" SET NOT NULL;

UPDATE "CandidateProfile" cp
SET
  "assessmentStatus" = 'PASSED',
  "assessmentCompletedAt" = COALESCE(cp."assessmentCompletedAt", ca."createdAt")
FROM "CandidateAssessment" ca
WHERE ca."candidateId" = cp."id";
