-- Admin account deletion: a deleted user keeps its row (payment orders,
-- invoices and the audit trail reference it) with personal data erased and
-- this terminal status. See lib/account-deletion.ts.

ALTER TYPE "UserStatus" ADD VALUE IF NOT EXISTS 'DELETED';
