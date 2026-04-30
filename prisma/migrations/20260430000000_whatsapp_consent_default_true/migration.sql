-- Flip the column default for whatsappConsent so newly-created candidates
-- are opted in by default. Existing rows are left untouched: we don't want
-- to override an explicit opt-out a user already saved.
ALTER TABLE "CandidateProfile"
  ALTER COLUMN "whatsappConsent" SET DEFAULT true;
