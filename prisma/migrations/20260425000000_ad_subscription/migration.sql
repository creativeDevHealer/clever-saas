-- Add AD_SUBSCRIPTION variant to PaymentOrderType so the webhook can
-- distinguish monthly-recurring ad plans from the one-time CREDITS
-- flow and from the candidate-database SUBSCRIPTION product.
ALTER TYPE "PaymentOrderType" ADD VALUE IF NOT EXISTS 'AD_SUBSCRIPTION';

-- Monthly-recurring ad credit plan. One row per employer. `providerToken`
-- holds the Tranzila reusable-token (cred_type=8) used to charge on
-- renewal. `nextRenewalAt` is the calendar anniversary of the initial
-- charge; a daily cron picks up due rows, charges, bumps the date.
CREATE TABLE "AdSubscription" (
  "id"              TEXT NOT NULL,
  "employerId"      TEXT NOT NULL,
  "packageCode"     TEXT NOT NULL,
  "adsPerCycle"     INTEGER NOT NULL,
  "adDurationWeeks" INTEGER NOT NULL,
  "priceAgorot"     INTEGER NOT NULL,
  "active"          BOOLEAN NOT NULL DEFAULT true,
  "providerToken"   TEXT,
  "nextRenewalAt"   TIMESTAMP(3) NOT NULL,
  "lastChargedAt"   TIMESTAMP(3),
  "lastFailedAt"    TIMESTAMP(3),
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AdSubscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdSubscription_employerId_key" ON "AdSubscription"("employerId");
CREATE INDEX "AdSubscription_active_nextRenewalAt_idx" ON "AdSubscription"("active", "nextRenewalAt");

ALTER TABLE "AdSubscription"
  ADD CONSTRAINT "AdSubscription_employerId_fkey"
  FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE;
