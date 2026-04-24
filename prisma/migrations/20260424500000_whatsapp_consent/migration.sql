-- Per PRD §4.2, outbound WhatsApp to a candidate requires explicit consent.
-- Default false — existing candidates must opt in via the profile toggle
-- before Clever sends them any WhatsApp.

ALTER TABLE "CandidateProfile"
  ADD COLUMN "whatsappConsent" BOOLEAN NOT NULL DEFAULT false;
