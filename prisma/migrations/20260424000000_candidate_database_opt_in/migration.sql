-- Candidate opt-in flag for the paid employer database search.
-- Default true so existing candidates remain discoverable; they can opt
-- out later from the profile page. Per PRD: when false the candidate is
-- hidden from search entirely.

ALTER TABLE "CandidateProfile"
  ADD COLUMN "databaseOptIn" BOOLEAN NOT NULL DEFAULT true;
