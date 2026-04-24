-- Convert candidate-database subscription from one-time purchase to a
-- Stripe-managed recurring subscription. Stripe owns the lifecycle:
-- `invoice.paid` extends our `expiresAt`, `customer.subscription.deleted`
-- flips `active` off. The previous expiry-cron is going away.

ALTER TABLE "EmployerSubscription"
  ADD COLUMN "stripeDbSubscriptionId" TEXT;

CREATE UNIQUE INDEX "EmployerSubscription_stripeDbSubscriptionId_key"
  ON "EmployerSubscription"("stripeDbSubscriptionId");
