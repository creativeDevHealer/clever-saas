-- Admin Panel Phase 2 — Batch C (monetization).
--
-- PRD §3 (employer commercial actions), §4 (high-value payer tags),
-- §5 (coupons), §6 (custom deals), §7 (billing admin).

CREATE TYPE "CouponProductType" AS ENUM ('ONE_TIME', 'SUBSCRIPTION', 'BOTH');
CREATE TYPE "CustomDealType"    AS ENUM ('ONE_TIME_PACKAGE', 'SUBSCRIPTION');
CREATE TYPE "CustomDealStatus"  AS ENUM ('OFFERED', 'ACTIVE', 'CANCELLED', 'EXPIRED');
CREATE TYPE "EmployerTag"       AS ENUM ('VIP', 'PARTNER');

-- §4.3 relationship labels + account-management notes.
ALTER TABLE "EmployerProfile" ADD COLUMN "tags" "EmployerTag"[] NOT NULL DEFAULT ARRAY[]::"EmployerTag"[];
ALTER TABLE "EmployerProfile" ADD COLUMN "internalNotes" TEXT;

-- §7.1 discount trail on every order. `amountAgorot` remains the amount
-- actually charged; these say what it would have been and why it wasn't.
ALTER TABLE "PaymentOrder" ADD COLUMN "originalAmountAgorot" INTEGER;
ALTER TABLE "PaymentOrder" ADD COLUMN "discountPercent" INTEGER;
ALTER TABLE "PaymentOrder" ADD COLUMN "couponId" TEXT;
ALTER TABLE "PaymentOrder" ADD COLUMN "couponCode" TEXT;
ALTER TABLE "PaymentOrder" ADD COLUMN "customDealId" TEXT;

CREATE INDEX "PaymentOrder_status_createdAt_idx"    ON "PaymentOrder"("status", "createdAt" DESC);
CREATE INDEX "PaymentOrder_orderType_createdAt_idx" ON "PaymentOrder"("orderType", "createdAt" DESC);

-- §5.2 coupons. Single-use globally: `redeemedAt` is the latch, and the
-- consuming write is a conditional UPDATE ... WHERE "redeemedAt" IS NULL so
-- two simultaneous checkouts cannot both redeem the same code.
CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "discountPercent" INTEGER NOT NULL,
    "productType" "CouponProductType" NOT NULL DEFAULT 'BOTH',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMP(3),
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "redeemedAt" TIMESTAMP(3),
    "redeemedByEmployerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon"("code");
CREATE INDEX "Coupon_active_redeemedAt_idx" ON "Coupon"("active", "redeemedAt");
CREATE INDEX "Coupon_createdAt_idx" ON "Coupon"("createdAt" DESC);

-- §5.3 redemption log. Prices are snapshotted because the package
-- catalogue changes over time and this must still describe what was paid.
CREATE TABLE "CouponRedemption" (
    "id" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "couponCode" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "paymentOrderId" TEXT,
    "packageCode" TEXT NOT NULL,
    "originalAmountAgorot" INTEGER NOT NULL,
    "discountPercent" INTEGER NOT NULL,
    "finalAmountAgorot" INTEGER NOT NULL,
    "isSubscription" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CouponRedemption_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CouponRedemption_paymentOrderId_key" ON "CouponRedemption"("paymentOrderId");
CREATE INDEX "CouponRedemption_employerId_createdAt_idx" ON "CouponRedemption"("employerId", "createdAt" DESC);
CREATE INDEX "CouponRedemption_createdAt_idx" ON "CouponRedemption"("createdAt" DESC);

-- §3.4 / §7.5 permanent employer discounts. History is retained (rows are
-- deactivated, not overwritten) so the registry can show who set what.
CREATE TABLE "EmployerDiscount" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "discountPercent" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployerDiscount_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmployerDiscount_employerId_active_idx" ON "EmployerDiscount"("employerId", "active");
CREATE INDEX "EmployerDiscount_createdAt_idx" ON "EmployerDiscount"("createdAt" DESC);

-- §6 custom deals.
CREATE TABLE "CustomDeal" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "type" "CustomDealType" NOT NULL,
    "status" "CustomDealStatus" NOT NULL DEFAULT 'OFFERED',
    "postings" INTEGER NOT NULL,
    "durationWeeks" INTEGER NOT NULL,
    "pricePerPostingIls" INTEGER,
    "priceIls" INTEGER NOT NULL,
    "autoRenew" BOOLEAN NOT NULL DEFAULT true,
    "minCommitmentMonths" INTEGER,
    "cancellationRules" TEXT,
    "expiresAt" TIMESTAMP(3),
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "stripePriceId" TEXT,
    "stripeSubscriptionId" TEXT,
    "activatedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomDeal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CustomDeal_stripeSubscriptionId_key" ON "CustomDeal"("stripeSubscriptionId");
CREATE INDEX "CustomDeal_employerId_status_idx" ON "CustomDeal"("employerId", "status");
CREATE INDEX "CustomDeal_createdAt_idx" ON "CustomDeal"("createdAt" DESC);

-- §3.2 free posting grants. The credits land in EmployerSubscription's
-- existing buckets so the publish flow consumes them unchanged; this table
-- records who granted what and why.
CREATE TABLE "FreePostingGrant" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "durationWeeks" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FreePostingGrant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FreePostingGrant_employerId_createdAt_idx" ON "FreePostingGrant"("employerId", "createdAt" DESC);

-- Foreign keys.
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_redeemedByEmployerId_fkey"
    FOREIGN KEY ("redeemedByEmployerId") REFERENCES "EmployerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_couponId_fkey"
    FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_employerId_fkey"
    FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_paymentOrderId_fkey"
    FOREIGN KEY ("paymentOrderId") REFERENCES "PaymentOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "EmployerDiscount" ADD CONSTRAINT "EmployerDiscount_employerId_fkey"
    FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployerDiscount" ADD CONSTRAINT "EmployerDiscount_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CustomDeal" ADD CONSTRAINT "CustomDeal_employerId_fkey"
    FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomDeal" ADD CONSTRAINT "CustomDeal_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FreePostingGrant" ADD CONSTRAINT "FreePostingGrant_employerId_fkey"
    FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FreePostingGrant" ADD CONSTRAINT "FreePostingGrant_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_customDealId_fkey"
    FOREIGN KEY ("customDealId") REFERENCES "CustomDeal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
