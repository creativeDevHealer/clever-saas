-- Notification preferences foundation.
-- Adds:
--   1. New NotificationType values for triggers the PRD calls out but
--      we didn't have rows for (job expiring, sub expiring, payment
--      failed, support reply, profile nudge, db pricing switch,
--      application-from-invite).
--   2. NotificationTiming enum for the immediate-vs-digest choice on
--      match notifications.
--   3. User.timezone — IANA tz used by the daily-digest and
--      profile-nudge crons to pick a local 08:00 hour. Defaults to
--      Asia/Jerusalem (Israeli market).
--   4. NotificationPreference table — per-user, per-type channel +
--      timing settings. Rows are created lazily; missing rows mean
--      "send email + WhatsApp (if consent), immediate timing".
--   5. Notification.digestedAt / Notification.emailedAt — let the
--      digest cron pick up only un-digested rows and let immediate
--      sends be idempotent.

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'JOB_EXPIRING';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SUBSCRIPTION_EXPIRING';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_FAILED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SUPPORT_MESSAGE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PROFILE_NUDGE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'DB_PRICING_SWITCH';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'APPLICATION_FROM_INVITE';

CREATE TYPE "NotificationTiming" AS ENUM ('IMMEDIATE', 'DAILY_DIGEST');

ALTER TABLE "User"
  ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Asia/Jerusalem';

ALTER TABLE "Notification"
  ADD COLUMN "digestedAt" TIMESTAMP(3),
  ADD COLUMN "emailedAt"  TIMESTAMP(3);

CREATE INDEX "Notification_type_digestedAt_createdAt_idx"
  ON "Notification" ("type", "digestedAt", "createdAt");

CREATE TABLE "NotificationPreference" (
  "id"              TEXT NOT NULL,
  "userId"          TEXT NOT NULL,
  "type"            "NotificationType" NOT NULL,
  "emailEnabled"    BOOLEAN NOT NULL DEFAULT true,
  "whatsappEnabled" BOOLEAN NOT NULL DEFAULT true,
  "timing"          "NotificationTiming" NOT NULL DEFAULT 'IMMEDIATE',
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NotificationPreference_userId_type_key"
  ON "NotificationPreference" ("userId", "type");

ALTER TABLE "NotificationPreference"
  ADD CONSTRAINT "NotificationPreference_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
