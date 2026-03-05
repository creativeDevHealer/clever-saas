-- Add new columns first
ALTER TABLE "JobPosting" 
  ADD COLUMN IF NOT EXISTS "adDuration" INTEGER,
  ADD COLUMN IF NOT EXISTS "adVisibility" TEXT,
  ADD COLUMN IF NOT EXISTS "averageDealSize" INTEGER,
  ADD COLUMN IF NOT EXISTS "averageTenureSalesReps" TEXT,
  ADD COLUMN IF NOT EXISTS "averageTotalCompensation" INTEGER,
  ADD COLUMN IF NOT EXISTS "coachingRoutineCoachType" TEXT,
  ADD COLUMN IF NOT EXISTS "companyTenure" TEXT,
  ADD COLUMN IF NOT EXISTS "daysWorkingHoursRange" TEXT,
  ADD COLUMN IF NOT EXISTS "employmentScope" TEXT,
  ADD COLUMN IF NOT EXISTS "jobRegion" TEXT,
  ADD COLUMN IF NOT EXISTS "keyResponsibilities" TEXT,
  ADD COLUMN IF NOT EXISTS "kpisMeasurements" TEXT,
  ADD COLUMN IF NOT EXISTS "languagesRequired" TEXT,
  ADD COLUMN IF NOT EXISTS "leadOrigin" TEXT,
  ADD COLUMN IF NOT EXISTS "maximumTotalCompensation" INTEGER,
  ADD COLUMN IF NOT EXISTS "minimumRequirements" TEXT,
  ADD COLUMN IF NOT EXISTS "productsServicesSold" TEXT,
  ADD COLUMN IF NOT EXISTS "requiredExperience" TEXT,
  ADD COLUMN IF NOT EXISTS "salesDepartmentSize" TEXT,
  ADD COLUMN IF NOT EXISTS "salesDepartmentTenure" TEXT,
  ADD COLUMN IF NOT EXISTS "salesInteractionFormat" TEXT,
  ADD COLUMN IF NOT EXISTS "salesManagerTenure" TEXT,
  ADD COLUMN IF NOT EXISTS "salesMethodology" TEXT,
  ADD COLUMN IF NOT EXISTS "salesRepBenefitsPerks" TEXT,
  ADD COLUMN IF NOT EXISTS "trainingProgramAvailable" TEXT,
  ADD COLUMN IF NOT EXISTS "trainingProgramDuration" TEXT,
  ADD COLUMN IF NOT EXISTS "workLocation" TEXT;

-- Migrate data from old columns to new columns
-- Convert anonymous (boolean) to adVisibility (string)
UPDATE "JobPosting" SET "adVisibility" = CASE WHEN "anonymous" = true THEN 'Anonymous' ELSE 'Public' END WHERE "adVisibility" IS NULL;

-- Migrate experienceBracket to requiredExperience
UPDATE "JobPosting" SET "requiredExperience" = "experienceBracket" WHERE "requiredExperience" IS NULL AND "experienceBracket" IS NOT NULL;

-- Migrate region to jobRegion
UPDATE "JobPosting" SET "jobRegion" = "region" WHERE "jobRegion" IS NULL AND "region" IS NOT NULL;

-- Migrate geographicFocus to jobRegion (if jobRegion is still null)
UPDATE "JobPosting" SET "jobRegion" = "geographicFocus" WHERE "jobRegion" IS NULL AND "geographicFocus" IS NOT NULL;

-- Migrate interactionType to salesInteractionFormat
UPDATE "JobPosting" SET "salesInteractionFormat" = "interactionType" WHERE "salesInteractionFormat" IS NULL AND "interactionType" IS NOT NULL;

-- Migrate employmentExtent to employmentScope
UPDATE "JobPosting" SET "employmentScope" = "employmentExtent" WHERE "employmentScope" IS NULL AND "employmentExtent" IS NOT NULL;

-- Migrate languages to languagesRequired
UPDATE "JobPosting" SET "languagesRequired" = "languages" WHERE "languagesRequired" IS NULL AND "languages" IS NOT NULL;

-- Migrate leadTypes to leadOrigin
UPDATE "JobPosting" SET "leadOrigin" = "leadTypes" WHERE "leadOrigin" IS NULL AND "leadTypes" IS NOT NULL;

-- Migrate city to workLocation
UPDATE "JobPosting" SET "workLocation" = "city" WHERE "workLocation" IS NULL AND "city" IS NOT NULL;

-- Drop old columns
ALTER TABLE "JobPosting" 
  DROP COLUMN IF EXISTS "agentType",
  DROP COLUMN IF EXISTS "anonymous",
  DROP COLUMN IF EXISTS "availability",
  DROP COLUMN IF EXISTS "city",
  DROP COLUMN IF EXISTS "employmentExtent",
  DROP COLUMN IF EXISTS "experienceBracket",
  DROP COLUMN IF EXISTS "geographicFocus",
  DROP COLUMN IF EXISTS "interactionType",
  DROP COLUMN IF EXISTS "languages",
  DROP COLUMN IF EXISTS "leadTypes",
  DROP COLUMN IF EXISTS "optionalFieldsJson",
  DROP COLUMN IF EXISTS "positionScope",
  DROP COLUMN IF EXISTS "region";
