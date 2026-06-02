-- Candidate-controlled gate for the intro video. Default false matches
-- the existing identity-mask behaviour (video hidden from employers
-- until the candidate applies). Candidates can opt in via their profile
-- to have the video shown pre-application too.
ALTER TABLE "CandidateProfile"
  ADD COLUMN "introVideoVisibleBeforeApply" BOOLEAN NOT NULL DEFAULT false;
