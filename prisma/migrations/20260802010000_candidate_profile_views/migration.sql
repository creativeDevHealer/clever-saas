-- Admin Panel Phase 2 — Batch B: candidate profile view tracking.
--
-- PRD §2.2 ("High Profile Views, Low Invites") and §2.3 (Top Candidates by
-- profile views) both rank on a metric that did not exist. One row per
-- (employer, candidate) pair keeps the table bounded while still giving
-- total views (SUM(viewCount)) and unique viewers (COUNT(*)).

CREATE TABLE "CandidateProfileView" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "viewCount" INTEGER NOT NULL DEFAULT 1,
    "firstViewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastViewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateProfileView_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CandidateProfileView_employerId_candidateId_key"
    ON "CandidateProfileView"("employerId", "candidateId");
CREATE INDEX "CandidateProfileView_candidateId_idx" ON "CandidateProfileView"("candidateId");
CREATE INDEX "CandidateProfileView_lastViewedAt_idx" ON "CandidateProfileView"("lastViewedAt" DESC);

ALTER TABLE "CandidateProfileView" ADD CONSTRAINT "CandidateProfileView_employerId_fkey"
    FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidateProfileView" ADD CONSTRAINT "CandidateProfileView_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- JobPosting.viewsCount has existed since the initial migration but nothing
-- ever wrote to it, so every job reads as zero views. The smart lists in
-- PRD §2.1/§2.3 rank on it, so GET /api/jobs/[id] now increments it. No
-- backfill is possible — historical views were never recorded.
CREATE INDEX "JobPosting_viewsCount_idx" ON "JobPosting"("viewsCount" DESC);
