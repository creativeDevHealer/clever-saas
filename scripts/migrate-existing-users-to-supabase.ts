/**
 * One-shot migration: for every existing `User` row without an `authUserId`,
 * create a matching Supabase auth user and send them a password-reset email
 * so they can set a new password on first login.
 *
 * Run:
 *   npx tsx scripts/migrate-existing-users-to-supabase.ts
 *
 * Requires:
 *   - DATABASE_URL / DIRECT_URL pointed at the same DB the app uses
 *   - NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 *   - Supabase Auth "Site URL" set to your deployed APP_URL (used in
 *     reset-email redirects)
 *
 * Safe to re-run — users with `authUserId` already set are skipped.
 */
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function main() {
  const admin = getAdminClient();
  const appUrl = process.env.APP_URL?.replace(/\/$/, "") ?? "http://localhost:3000";
  const redirectTo = `${appUrl}/api/auth/callback?next=/update-password`;

  const users = await prisma.user.findMany({
    where: { authUserId: null },
    select: { id: true, email: true, fullName: true, phone: true },
    orderBy: { createdAt: "asc" },
  });

  console.log(`Migrating ${users.length} users…`);

  let created = 0;
  let linked = 0;
  let emailed = 0;
  let skipped = 0;

  for (const user of users) {
    const email = user.email.toLowerCase();

    // Some Supabase users may already exist (e.g. prior partial migrations).
    // Look them up by email first so we can link rather than try to recreate.
    let authUserId: string | null = null;

    const { data: listData } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1,
      // `filter` is not supported in all versions; walking listUsers works but
      // is slow for large datasets. Consider batching if you have >10k users.
    });
    const existing = listData?.users?.find((u) => u.email?.toLowerCase() === email);

    if (existing) {
      authUserId = existing.id;
      linked += 1;
    } else {
      const { data: createData, error: createError } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { fullName: user.fullName, phone: user.phone ?? null },
      });
      if (createError || !createData.user) {
        console.error(`  ✗ ${email}: ${createError?.message ?? "unknown error"}`);
        skipped += 1;
        continue;
      }
      authUserId = createData.user.id;
      created += 1;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { authUserId },
    });

    // Send password-reset email so the user can set a password.
    const { error: resetError } = await admin.auth.resetPasswordForEmail(email, { redirectTo });
    if (resetError) {
      console.error(`  ! ${email}: reset email failed - ${resetError.message}`);
    } else {
      emailed += 1;
    }

    console.log(`  ✓ ${email}`);
  }

  console.log(`\nDone. created=${created} linked=${linked} emailed=${emailed} skipped=${skipped}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
