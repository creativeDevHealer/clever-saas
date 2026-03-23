DO $$
BEGIN
  CREATE TYPE "CompanyRegistrationStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "EmployerProfile"
ADD COLUMN IF NOT EXISTS "companyRegistrationDocumentUrl" TEXT,
ADD COLUMN IF NOT EXISTS "companyRegistrationStatus" "CompanyRegistrationStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
ADD COLUMN IF NOT EXISTS "companyRegistrationSubmittedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "companyRegistrationReviewedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "companyRegistrationRejectedReason" TEXT;
