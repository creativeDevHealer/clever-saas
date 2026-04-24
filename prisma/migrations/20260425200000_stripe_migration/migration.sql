-- Move billing from Tranzila to Stripe.
-- Stripe owns subscription lifecycle + recurring billing, so:
--   * EmployerProfile.stripeCustomerId — created on first Stripe checkout,
--     reused for every later purchase so Stripe shows one customer history.
--   * AdSubscription.stripeSubscriptionId — links our row to the Stripe
--     subscription object. Replaces the Tranzila `providerToken` column.
-- The old `providerToken` column is dropped because nothing reads it
-- anymore; AD_SUBSCRIPTION ad subscriptions are being re-established
-- against Stripe.

ALTER TABLE "EmployerProfile"
  ADD COLUMN "stripeCustomerId" TEXT;

CREATE UNIQUE INDEX "EmployerProfile_stripeCustomerId_key"
  ON "EmployerProfile"("stripeCustomerId");

ALTER TABLE "AdSubscription"
  ADD COLUMN "stripeSubscriptionId" TEXT,
  DROP COLUMN "providerToken";

CREATE UNIQUE INDEX "AdSubscription_stripeSubscriptionId_key"
  ON "AdSubscription"("stripeSubscriptionId");
