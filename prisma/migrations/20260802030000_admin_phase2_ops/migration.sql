-- Admin Panel Phase 2 — Batch D (operations).
--
-- PRD §9 (support chat console), §10 (system settings, feature flags and
-- notification templates).

CREATE TYPE "SupportTag"      AS ENUM ('BILLING', 'MATCHING', 'BUG', 'ONBOARDING', 'OTHER');
CREATE TYPE "TemplateChannel" AS ENUM ('EMAIL', 'WHATSAPP', 'IN_APP');

-- §9.2/§9.3 support triage.
ALTER TABLE "SupportThread"  ADD COLUMN "tag" "SupportTag";
ALTER TABLE "SupportThread"  ADD COLUMN "closedAt" TIMESTAMP(3);
ALTER TABLE "SupportMessage" ADD COLUMN "internalNote" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "SupportThread_tag_idx"      ON "SupportThread"("tag");
CREATE INDEX "SupportThread_closedAt_idx" ON "SupportThread"("closedAt");

-- §10.4 template override layer. The hardcoded builders in lib/mail.ts
-- remain the fallback; a row here simply takes precedence when present.
CREATE TABLE "NotificationTemplate" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "channel" "TemplateChannel" NOT NULL,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NotificationTemplate_key_channel_key"
    ON "NotificationTemplate"("key", "channel");

ALTER TABLE "NotificationTemplate" ADD CONSTRAINT "NotificationTemplate_updatedById_fkey"
    FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- §10.1–§10.3 system settings. Every default reproduces the value the
-- code used before it became configurable, so an untouched row behaves
-- exactly as the platform does today.
ALTER TABLE "PlatformSetting" ADD COLUMN "candidateDbPaid" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PlatformSetting" ADD COLUMN "dbSwitchBroadcastDaysBefore" INTEGER NOT NULL DEFAULT 2;
ALTER TABLE "PlatformSetting" ADD COLUMN "matchDisplayThreshold" INTEGER;
ALTER TABLE "PlatformSetting" ADD COLUMN "highMatchAlertThreshold" INTEGER NOT NULL DEFAULT 70;
ALTER TABLE "PlatformSetting" ADD COLUMN "salaryTolerancePercent" INTEGER NOT NULL DEFAULT 20;
ALTER TABLE "PlatformSetting" ADD COLUMN "dailyDigestHour" INTEGER NOT NULL DEFAULT 8;
ALTER TABLE "PlatformSetting" ADD COLUMN "jobExpiryAlertDays" INTEGER[] NOT NULL DEFAULT ARRAY[3, 1];
ALTER TABLE "PlatformSetting" ADD COLUMN "matchingNotificationThreshold" INTEGER NOT NULL DEFAULT 70;
ALTER TABLE "PlatformSetting" ADD COLUMN "profileNudgeDelayHours" INTEGER NOT NULL DEFAULT 24;
