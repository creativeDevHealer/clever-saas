-- Add optional jobId so the notification dropdown can deep-link the
-- click to the related job's details modal. Nullable for backward
-- compatibility with existing rows and for notification types that
-- don't reference a job (e.g. MESSAGE).
ALTER TABLE "Notification" ADD COLUMN "jobId" TEXT;
