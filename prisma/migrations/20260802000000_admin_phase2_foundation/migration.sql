-- Admin Panel Phase 2 — Batch A (foundation): audit trail fields, Trust &
-- Safety report triage, and a permanent BANNED account status.
--
-- PRD §8 (Reports / Trust & Safety), §11 (Audit Trail).

-- 1. BANNED account status (PRD §8.2). Enforced in requireSession exactly
--    like SUSPENDED; the distinction is intent, not mechanism.
--    Safe inside a transaction on PG12+ so long as the new value is not
--    referenced in this same migration — it isn't.
ALTER TYPE "UserStatus" ADD VALUE 'BANNED';

-- 2. Why an account is in its current status. Snapshotted on User so the
--    reason survives independently of the audit trail.
ALTER TABLE "User" ADD COLUMN "statusReason" TEXT;
ALTER TABLE "User" ADD COLUMN "statusChangedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "statusChangedById" TEXT;

ALTER TABLE "User" ADD CONSTRAINT "User_statusChangedById_fkey"
    FOREIGN KEY ("statusChangedById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "User_role_status_idx" ON "User"("role", "status");

-- 3. Audit log fields required by PRD §11.2 beyond the Phase-1 shape.
ALTER TABLE "AdminAuditLog" ADD COLUMN "reason" TEXT;
ALTER TABLE "AdminAuditLog" ADD COLUMN "beforeValue" JSONB;
ALTER TABLE "AdminAuditLog" ADD COLUMN "afterValue" JSONB;
ALTER TABLE "AdminAuditLog" ADD COLUMN "relatedType" TEXT;
ALTER TABLE "AdminAuditLog" ADD COLUMN "relatedId" TEXT;

-- Filters in PRD §11.3 are by admin user, action type and date range.
CREATE INDEX "AdminAuditLog_adminId_createdAt_idx" ON "AdminAuditLog"("adminId", "createdAt" DESC);
CREATE INDEX "AdminAuditLog_action_createdAt_idx" ON "AdminAuditLog"("action", "createdAt" DESC);

-- 4. Report triage (PRD §8). The table already existed but had no status,
--    no internal notes and no handler — it was write-only until now.
CREATE TYPE "ReportStatus" AS ENUM ('NEW', 'IN_REVIEW', 'RESOLVED', 'DISMISSED');

ALTER TABLE "Report" ADD COLUMN "status" "ReportStatus" NOT NULL DEFAULT 'NEW';
ALTER TABLE "Report" ADD COLUMN "internalNotes" TEXT;
ALTER TABLE "Report" ADD COLUMN "handledById" TEXT;
ALTER TABLE "Report" ADD COLUMN "handledAt" TIMESTAMP(3);

-- Backfill existing rows, then drop the default so the column matches the
-- Prisma @updatedAt definition and no drift is reported.
ALTER TABLE "Report" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Report" ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "Report" ADD CONSTRAINT "Report_handledById_fkey"
    FOREIGN KEY ("handledById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt" DESC);
CREATE INDEX "Report_createdAt_idx" ON "Report"("createdAt" DESC);
