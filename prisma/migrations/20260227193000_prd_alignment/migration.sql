-- PRD alignment: matching criteria + employment history + reporting

-- Add enum value for JobStatus
ALTER TYPE "JobStatus" ADD VALUE IF NOT EXISTS 'CLOSED';

-- Create ReportTargetType enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ReportTargetType') THEN
    CREATE TYPE "ReportTargetType" AS ENUM ('CANDIDATE', 'EMPLOYER', 'JOB');
  END IF;
END$$;

-- Alter CandidateProfile
ALTER TABLE "CandidateProfile"
  ADD COLUMN IF NOT EXISTS "employmentExtent" TEXT,
  ADD COLUMN IF NOT EXISTS "geographicFocus" TEXT,
  ADD COLUMN IF NOT EXISTS "languages" TEXT,
  ADD COLUMN IF NOT EXISTS "experienceBracket" TEXT,
  ADD COLUMN IF NOT EXISTS "customerTypes" TEXT,
  ADD COLUMN IF NOT EXISTS "residenceCity" TEXT;

-- Alter EmployerProfile
ALTER TABLE "EmployerProfile"
  ADD COLUMN IF NOT EXISTS "businessIdType" TEXT,
  ADD COLUMN IF NOT EXISTS "businessIdValue" TEXT,
  ADD COLUMN IF NOT EXISTS "billingEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "billingAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "contactName" TEXT;

-- Alter JobPosting
ALTER TABLE "JobPosting"
  ADD COLUMN IF NOT EXISTS "employmentExtent" TEXT,
  ADD COLUMN IF NOT EXISTS "geographicFocus" TEXT,
  ADD COLUMN IF NOT EXISTS "languages" TEXT,
  ADD COLUMN IF NOT EXISTS "experienceBracket" TEXT,
  ADD COLUMN IF NOT EXISTS "customerTypes" TEXT;

-- Create EmploymentHistory table
CREATE TABLE IF NOT EXISTS "EmploymentHistory" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "startMonth" INTEGER NOT NULL,
  "startYear" INTEGER NOT NULL,
  "endMonth" INTEGER,
  "endYear" INTEGER,
  "isCurrent" BOOLEAN NOT NULL DEFAULT false,
  "companyName" TEXT NOT NULL,
  "companySells" TEXT NOT NULL,
  "averageDealSize" TEXT NOT NULL,
  "leadOrigin" TEXT NOT NULL,
  "customerTypes" TEXT NOT NULL,
  "salesInteractionFormat" TEXT NOT NULL,
  "roleTitle" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmploymentHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "EmploymentHistory_candidateId_idx" ON "EmploymentHistory"("candidateId");

ALTER TABLE "EmploymentHistory"
  ADD CONSTRAINT "EmploymentHistory_candidateId_fkey"
  FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create Report table
CREATE TABLE IF NOT EXISTS "Report" (
  "id" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "targetType" "ReportTargetType" NOT NULL,
  "targetCandidateId" TEXT,
  "targetEmployerId" TEXT,
  "targetJobId" TEXT,
  "reason" TEXT NOT NULL,
  "details" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Report_reporterId_idx" ON "Report"("reporterId");
CREATE INDEX IF NOT EXISTS "Report_targetType_idx" ON "Report"("targetType");

ALTER TABLE "Report"
  ADD CONSTRAINT "Report_reporterId_fkey"
  FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Report"
  ADD CONSTRAINT "Report_targetCandidateId_fkey"
  FOREIGN KEY ("targetCandidateId") REFERENCES "CandidateProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Report"
  ADD CONSTRAINT "Report_targetEmployerId_fkey"
  FOREIGN KEY ("targetEmployerId") REFERENCES "EmployerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Report"
  ADD CONSTRAINT "Report_targetJobId_fkey"
  FOREIGN KEY ("targetJobId") REFERENCES "JobPosting"("id") ON DELETE SET NULL ON UPDATE CASCADE;
