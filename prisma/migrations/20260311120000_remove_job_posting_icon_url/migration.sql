-- Remove iconUrl from JobPosting; company logo (employer) is used for display instead.
ALTER TABLE "JobPosting" DROP COLUMN IF EXISTS "iconUrl";
