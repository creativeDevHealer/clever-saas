-- Tracks the last time a user actively used the platform (loaded their
-- jobs feed, etc.) — distinct from updatedAt which only moves on writes.
-- Powers the employer dashboard "active candidates in the system" metric.
ALTER TABLE "User" ADD COLUMN "lastActiveAt" TIMESTAMP(3);

-- Seed existing rows with their last write time so the metric isn't all
-- zero on day one. It's an approximation (updatedAt moves on profile
-- edits), but a reasonable starting signal until real activity accrues.
UPDATE "User" SET "lastActiveAt" = "updatedAt" WHERE "lastActiveAt" IS NULL;
