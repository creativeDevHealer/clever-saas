-- Split the single `tokensRemaining` counter into 4 buckets: ad duration
-- (2 or 4 weeks) × source (one-time purchase or monthly subscription).
-- The publish route picks monthly first, then one-time, for the
-- requested duration. `tokensRemaining` is kept as a denormalized total
-- for backward UI compat until we've migrated readers.

ALTER TABLE "EmployerSubscription"
  ADD COLUMN "postsTwoWeekOneTime" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "postsTwoWeekMonthly" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "postsFourWeekOneTime" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "postsFourWeekMonthly" INTEGER NOT NULL DEFAULT 0;

-- Back-fill existing tokens into the 4-week one-time bucket. This
-- matches the default posting duration the app has been using, and
-- keeps already-granted credits usable after the migration.
UPDATE "EmployerSubscription"
SET "postsFourWeekOneTime" = "tokensRemaining"
WHERE "tokensRemaining" > 0;
