-- 1. Add INVITE notification type.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'INVITE';

-- 2. Employer reversible "not relevant" marker on a candidate for a job.
CREATE TABLE "EmployerCandidateNotRelevant" (
  "id"          TEXT NOT NULL,
  "employerId"  TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "jobId"       TEXT NOT NULL,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmployerCandidateNotRelevant_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EmployerCandidateNotRelevant_unique"
  ON "EmployerCandidateNotRelevant"("employerId", "candidateId", "jobId");
CREATE INDEX "EmployerCandidateNotRelevant_candidateId_idx"
  ON "EmployerCandidateNotRelevant"("candidateId");
CREATE INDEX "EmployerCandidateNotRelevant_jobId_idx"
  ON "EmployerCandidateNotRelevant"("jobId");

ALTER TABLE "EmployerCandidateNotRelevant"
  ADD CONSTRAINT "EmployerCandidateNotRelevant_employerId_fkey"
  FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE;
ALTER TABLE "EmployerCandidateNotRelevant"
  ADD CONSTRAINT "EmployerCandidateNotRelevant_candidateId_fkey"
  FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE;
ALTER TABLE "EmployerCandidateNotRelevant"
  ADD CONSTRAINT "EmployerCandidateNotRelevant_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id") ON DELETE CASCADE;

-- 3. Candidate reversible "not relevant" marker on a job.
CREATE TABLE "CandidateJobNotRelevant" (
  "id"          TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "jobId"       TEXT NOT NULL,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CandidateJobNotRelevant_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CandidateJobNotRelevant_unique"
  ON "CandidateJobNotRelevant"("candidateId", "jobId");
CREATE INDEX "CandidateJobNotRelevant_candidateId_idx"
  ON "CandidateJobNotRelevant"("candidateId");
CREATE INDEX "CandidateJobNotRelevant_jobId_idx"
  ON "CandidateJobNotRelevant"("jobId");

ALTER TABLE "CandidateJobNotRelevant"
  ADD CONSTRAINT "CandidateJobNotRelevant_candidateId_fkey"
  FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE;
ALTER TABLE "CandidateJobNotRelevant"
  ADD CONSTRAINT "CandidateJobNotRelevant_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id") ON DELETE CASCADE;

-- 4. Employer invites a recommended candidate to apply for a specific job.
CREATE TABLE "Invitation" (
  "id"          TEXT NOT NULL,
  "employerId"  TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "jobId"       TEXT NOT NULL,
  "note"        TEXT,
  "createdById" TEXT NOT NULL,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Invitation_unique"
  ON "Invitation"("employerId", "candidateId", "jobId");
CREATE INDEX "Invitation_candidateId_idx" ON "Invitation"("candidateId");
CREATE INDEX "Invitation_jobId_idx" ON "Invitation"("jobId");

ALTER TABLE "Invitation"
  ADD CONSTRAINT "Invitation_employerId_fkey"
  FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE;
ALTER TABLE "Invitation"
  ADD CONSTRAINT "Invitation_candidateId_fkey"
  FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE;
ALTER TABLE "Invitation"
  ADD CONSTRAINT "Invitation_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id") ON DELETE CASCADE;
ALTER TABLE "Invitation"
  ADD CONSTRAINT "Invitation_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE;
