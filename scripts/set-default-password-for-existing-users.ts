/**
 * One-shot utility: ensure every existing `User` row has a Supabase auth
 * account with the password "123456789". Handles both shapes of "previous"
 * user:
 *   - already-migrated (authUserId set) → just updates the password
 *   - not-yet-migrated (authUserId null) → creates a Supabase auth user
 *     with the default password, email pre-confirmed, and links authUserId
 *     back on the Prisma row
 *
 * Run:
 *   npx tsx scripts/set-default-password-for-existing-users.ts --yes
 *
 * Optional filters (repeatable):
 *   --email=foo@bar.com
 *
 * Requires:
 *   - DATABASE_URL / DIRECT_URL
 *   - NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 *
 * The --yes flag is required so this cannot be invoked by accident. Without
 * it the script prints the list of users that would be touched and exits.
 */
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "@prisma/client";

const DEFAULT_PASSWORD = "123456789";
const prisma = new PrismaClient();

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function parseArgs(argv: string[]) {
  const confirm = argv.includes("--yes");
  const emails = argv
    .filter((arg) => arg.startsWith("--email="))
    .map((arg) => arg.slice("--email=".length).trim().toLowerCase())
    .filter(Boolean);
  return { confirm, emails };
}

type Admin = ReturnType<typeof getAdminClient>;

async function findExistingAuthUserIdByEmail(admin: Admin, email: string): Promise<string | null> {
  // Walk pages of auth users looking for a match. listUsers caps at ~1000/page.
  const target = email.toLowerCase();
  let page = 1;
  const perPage = 200;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users.find((u) => u.email?.toLowerCase() === target);
    if (match) return match.id;
    if (!data.users.length || data.users.length < perPage) return null;
    page += 1;
    if (page > 50) return null; // hard stop at ~10k users
  }
}

async function main() {
  const { confirm, emails } = parseArgs(process.argv.slice(2));
  const admin = getAdminClient();

  const users = await prisma.user.findMany({
    where: emails.length ? { email: { in: emails, mode: "insensitive" } } : undefined,
    select: { id: true, email: true, fullName: true, phone: true, authUserId: true },
    orderBy: { createdAt: "asc" },
  });

  console.log(`Found ${users.length} user(s) matching criteria.`);
  if (emails.length) console.log(`Filter: email in [${emails.join(", ")}]`);

  if (!confirm) {
    console.log("\nDry run - pass --yes to set every matched user's password to '123456789'.\n");
    for (const u of users) {
      console.log(`  • ${u.email}  ${u.authUserId ? "(migrated)" : "(not migrated - will create)"}`);
    }
    return;
  }

  let updated = 0;
  let createdAndSet = 0;
  let linkedAndSet = 0;
  let failed = 0;

  for (const user of users) {
    const email = user.email.toLowerCase();
    try {
      let authUserId = user.authUserId;

      if (!authUserId) {
        // Try to create a new Supabase auth user with the default password.
        const { data: createData, error: createError } = await admin.auth.admin.createUser({
          email,
          password: DEFAULT_PASSWORD,
          email_confirm: true,
          user_metadata: { fullName: user.fullName, phone: user.phone ?? null },
        });

        if (createError || !createData?.user) {
          // A Supabase auth user may already exist for this email from a
          // prior partial run — find and link it, then update its password.
          const existingId = await findExistingAuthUserIdByEmail(admin, email);
          if (!existingId) {
            console.error(`  ✗ ${email}: ${createError?.message ?? "create failed, no existing user"}`);
            failed += 1;
            continue;
          }
          authUserId = existingId;
          const { error: updErr } = await admin.auth.admin.updateUserById(existingId, {
            password: DEFAULT_PASSWORD,
          });
          if (updErr) {
            console.error(`  ✗ ${email}: link ok but password update failed - ${updErr.message}`);
            failed += 1;
            continue;
          }
          await prisma.user.update({ where: { id: user.id }, data: { authUserId } });
          console.log(`  ✓ ${email} (linked existing auth user + password set)`);
          linkedAndSet += 1;
          continue;
        }

        authUserId = createData.user.id;
        await prisma.user.update({ where: { id: user.id }, data: { authUserId } });
        console.log(`  ✓ ${email} (created + password set)`);
        createdAndSet += 1;
        continue;
      }

      const { error } = await admin.auth.admin.updateUserById(authUserId, {
        password: DEFAULT_PASSWORD,
      });
      if (error) {
        console.error(`  ✗ ${email}: ${error.message}`);
        failed += 1;
      } else {
        console.log(`  ✓ ${email} (password updated)`);
        updated += 1;
      }
    } catch (err) {
      console.error(`  ✗ ${email}: ${(err as Error).message}`);
      failed += 1;
    }
  }

  console.log(
    `\nDone. updated=${updated} created=${createdAndSet} linked=${linkedAndSet} failed=${failed}`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
