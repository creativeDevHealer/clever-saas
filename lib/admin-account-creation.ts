import { UserRole } from "@prisma/client";

import { normalizePhoneForStorage } from "./phone";
import { prisma } from "./prisma";
import { getSupabaseAdminClient } from "./supabase-admin";

export type AdminCreatedRole = "CANDIDATE" | "EMPLOYER";

export type CreateAccountInput = {
  role: AdminCreatedRole;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  /** Required for employers — seeds `EmployerProfile.companyName`. */
  companyName?: string | null;
  /**
   * Skip the onboarding wizard on first login. Admin-created accounts default
   * to `true`: the point of creating one here is not to walk the wizard again.
   * The profile is still empty, so it will read as low-completeness until
   * someone fills it in.
   */
  markOnboarded: boolean;
};

export type CreateAccountResult =
  | { ok: true; userId: string; profileId: string; fullName: string }
  | { ok: false; code: number; error: string };

/**
 * Create a fully working candidate or employer account from the admin panel.
 *
 * Mirrors what public registration + role selection do together
 * (`/api/auth/register` then `/api/onboarding/role`): a Supabase auth user so
 * the person can actually sign in, the `User` row keyed to it, and the
 * role's profile row — including the 2 gifted 2-week ads an employer normally
 * receives, so an admin-made employer behaves like a real one.
 *
 * The auth user is created first because the `User` row needs its id. If the
 * database write then fails we delete it again, otherwise the email would be
 * locked inside Supabase with no profile behind it and could never be
 * registered again.
 */
export async function createAdminAccount(
  input: CreateAccountInput,
): Promise<CreateAccountResult> {
  const email = input.email.trim().toLowerCase();
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const fullName = [firstName, lastName].filter(Boolean).join(" ") || email;
  const phone = normalizePhoneForStorage(input.phone ?? null);
  const companyName = input.companyName?.trim() || null;

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    return { ok: false, code: 409, error: "That email already belongs to an account." };
  }

  const admin = getSupabaseAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password: input.password,
    // Same as public registration: skip the confirmation email so the account
    // is usable the moment it is created.
    email_confirm: true,
    user_metadata: { fullName, phone },
  });

  if (createError || !created.user) {
    if (createError?.message?.toLowerCase().includes("already")) {
      return { ok: false, code: 409, error: "That email already belongs to an account." };
    }
    return { ok: false, code: 500, error: "Could not create the sign-in account." };
  }

  const authUserId = created.user.id;

  try {
    const user = await prisma.user.create({
      data: {
        fullName,
        firstName: firstName || null,
        lastName: lastName || null,
        email,
        phone,
        authUserId,
        role: input.role === "EMPLOYER" ? UserRole.EMPLOYER : UserRole.CANDIDATE,
        ...(input.role === "CANDIDATE"
          ? {
              candidate: {
                create: {
                  onboardingStep: input.markOnboarded ? 4 : 1,
                  onboardingCompleted: input.markOnboarded,
                  whatsappConsent: true,
                },
              },
            }
          : {
              employer: {
                create: {
                  onboardingCompleted: input.markOnboarded,
                  companyName,
                  postingDurationWeeks: 2,
                  // Gift: 2 free 2-week ads, exactly as role selection grants.
                  // `postingPackageSize` is a denormalized display field that
                  // mirrors the credit count, so it is seeded to match.
                  postingPackageSize: 2,
                  subscription: {
                    create: {
                      active: false,
                      planType: "BASIC",
                      // Denormalized sum of the four bucket fields.
                      tokensRemaining: 2,
                      durationWeeks: 2,
                      postsTwoWeekOneTime: 2,
                    },
                  },
                },
              },
            }),
      },
      select: {
        id: true,
        fullName: true,
        candidate: { select: { id: true } },
        employer: { select: { id: true } },
      },
    });

    const profileId =
      input.role === "EMPLOYER" ? user.employer?.id : user.candidate?.id;

    return {
      ok: true,
      userId: user.id,
      profileId: profileId ?? "",
      fullName: user.fullName,
    };
  } catch {
    await admin.auth.admin.deleteUser(authUserId).catch(() => undefined);
    return { ok: false, code: 500, error: "Could not create the account." };
  }
}
