-- Add PAYMENT_SUCCESS to NotificationType so successful purchases get an
-- in-app notification row (the email receipt is sent separately by the
-- Stripe webhook). Idempotent — safe to re-run.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_SUCCESS';
