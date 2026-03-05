-- AlterTable
ALTER TABLE "CandidateProfile" DROP COLUMN IF EXISTS "region",
DROP COLUMN IF EXISTS "city",
DROP COLUMN IF EXISTS "positionScope",
DROP COLUMN IF EXISTS "interactionType",
DROP COLUMN IF EXISTS "employmentExtent",
DROP COLUMN IF EXISTS "geographicFocus",
DROP COLUMN IF EXISTS "experienceBracket",
DROP COLUMN IF EXISTS "customerTypes",
DROP COLUMN IF EXISTS "about",
DROP COLUMN IF EXISTS "achievements",
DROP COLUMN IF EXISTS "hideCurrentEmployer",
DROP COLUMN IF EXISTS "currentEmployerName",
DROP COLUMN IF EXISTS "candidateExpectations";

-- AlterTable
ALTER TABLE "CandidateProfile" ADD COLUMN IF NOT EXISTS "jobRegion" TEXT,
ADD COLUMN IF NOT EXISTS "employmentScope" TEXT,
ADD COLUMN IF NOT EXISTS "candidateBenefitsPerks" TEXT;
