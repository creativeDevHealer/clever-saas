-- Optional employer-side toggle that hides Company Size from the
-- candidate-facing job view even on non-anonymous postings. Mirrors
-- the existing salary-visibility flag pattern on JobPosting. Default
-- false preserves prior behavior — employers who set a company size
-- continue to expose it unless they explicitly opt out.
ALTER TABLE "EmployerProfile"
  ADD COLUMN "hideCompanySize" BOOLEAN NOT NULL DEFAULT false;
