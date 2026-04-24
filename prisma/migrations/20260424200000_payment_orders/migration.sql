-- Tranzila payment order tracking.

CREATE TYPE "PaymentOrderType" AS ENUM ('CREDITS', 'SUBSCRIPTION');
CREATE TYPE "PaymentOrderStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED');

CREATE TABLE "PaymentOrder" (
  "id"            TEXT NOT NULL,
  "employerId"    TEXT NOT NULL,
  "userId"        TEXT NOT NULL,
  "orderType"     "PaymentOrderType" NOT NULL,
  "packageCode"   TEXT NOT NULL,
  "amountAgorot"  INTEGER NOT NULL,
  "currency"      TEXT NOT NULL DEFAULT 'ILS',
  "status"        "PaymentOrderStatus" NOT NULL DEFAULT 'PENDING',
  "provider"      TEXT NOT NULL DEFAULT 'TRANZILA',
  "providerIndex" TEXT,
  "providerData"  JSONB,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt"   TIMESTAMP(3),
  CONSTRAINT "PaymentOrder_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PaymentOrder_employerId_createdAt_idx"
  ON "PaymentOrder"("employerId", "createdAt" DESC);

ALTER TABLE "PaymentOrder"
  ADD CONSTRAINT "PaymentOrder_employerId_fkey"
  FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE;
ALTER TABLE "PaymentOrder"
  ADD CONSTRAINT "PaymentOrder_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;
