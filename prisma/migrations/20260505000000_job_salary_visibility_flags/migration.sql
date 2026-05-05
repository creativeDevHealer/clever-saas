-- Add hide-from-candidate visibility flags for the two job salary fields.
-- Previously employers had to expose Base Salary and Average Total Comp
-- to publish a job; per the May-2026 PRD addendum both fields are now
-- optional and can be hidden from candidates while still being used by
-- the matching engine. Default false preserves prior behavior for
-- existing rows (visible if value is set).
ALTER TABLE "JobPosting"
  ADD COLUMN "hideBaseSalary" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "hideAverageTotalCompensation" BOOLEAN NOT NULL DEFAULT false;
