-- Migrate custom JWT auth to Supabase Auth.
-- * Add `authUserId` column linking User to auth.users.id (nullable; populated
--   either by the one-shot migration script or on first Supabase login).
-- * Drop `passwordHash` — credentials are now owned by Supabase Auth.

ALTER TABLE "User" ADD COLUMN "authUserId" UUID;
CREATE UNIQUE INDEX "User_authUserId_key" ON "User"("authUserId");

ALTER TABLE "User" DROP COLUMN "passwordHash";
