import { UserRole } from "@prisma/client";
import type { EmailOtpType, User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { prisma } from "@/lib/prisma";
import { parseSignupRoleOrigin, SIGNUP_ROLE_ORIGIN_COOKIE } from "@/lib/signup-role-origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function resolvePostAuthRoute(user: {
  role: UserRole | null;
  candidate: { onboardingCompleted: boolean; onboardingStep: number } | null;
  employer: { onboardingCompleted: boolean } | null;
}): string {
  if (!user.role) return "/onboarding";

  // Admins have no onboarding flow — straight to the admin panel.
  if (user.role === UserRole.ADMIN) return "/dashboard/admin";

  if (user.role === UserRole.EMPLOYER) {
    if (!user.employer?.onboardingCompleted) {
      return "/onboarding/employer/step-2";
    }
    return "/dashboard/employer";
  }

  if (!user.candidate?.onboardingCompleted) {
    const step = user.candidate?.onboardingStep ?? 2;
    if (step >= 4) return "/onboarding/candidate/step-4";
    if (step === 3) return "/onboarding/candidate/step-3";
    return "/onboarding/candidate/step-2";
  }
  return "/dashboard/candidate";
}

/**
 * Supabase email-link + OAuth callback.
 *
 * Accepts two URL shapes:
 * 1. `?code=xxx` — PKCE flow used by OAuth providers. Requires the PKCE
 *    code_verifier cookie, which is set on the device that initiated the
 *    flow. This is why OAuth must start and finish on the same device.
 * 2. `?token_hash=xxx&type=recovery|magiclink|invite|email|signup` — OTP
 *    flow. No PKCE required — works even when the user opens the email on
 *    a different device than where they requested it. We use this for
 *    password recovery so it survives cross-device (request on laptop,
 *    click email on phone).
 *
 * For OAuth signups (only reachable via the `code` path) we create the
 * matching DB `User` row on first callback so the rest of the app (which
 * keys off `User.authUserId`) has something to find.
 */
export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/auth/callback");
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const typeParam = url.searchParams.get("type");
  const nextParam = url.searchParams.get("next");
  const origin = url.origin;

  if (!code && !tokenHash) {
    return NextResponse.redirect(new URL("/?auth_error=missing_code", origin));
  }

  try {
    const supabase = await createSupabaseServerClient();

    let authUser: User | null = null;
    let isRecovery = false;

    if (tokenHash) {
      // OTP / token_hash flow — recovery, magiclink, invite, signup
      // confirmation. Doesn't require the PKCE code_verifier cookie, so
      // works cross-device.
      const otpType = (typeParam as EmailOtpType | null) ?? "recovery";
      isRecovery = otpType === "recovery";
      const { data, error } = await supabase.auth.verifyOtp({
        type: otpType,
        token_hash: tokenHash,
      });
      if (error || !data.user) {
        logApiError(context, error, { phase: "verify-otp", otpType });
        return NextResponse.redirect(
          new URL(
            `/?auth_error=${isRecovery ? "recovery_expired" : "verify_failed"}`,
            origin,
          ),
        );
      }
      authUser = data.user;
    } else if (code) {
      // PKCE code flow — OAuth (Google).
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data.user) {
        logApiError(context, error, { phase: "exchange-code" });
        return NextResponse.redirect(new URL("/?auth_error=exchange_failed", origin));
      }
      authUser = data.user;
    }

    if (!authUser) {
      return NextResponse.redirect(new URL("/?auth_error=callback_failed", origin));
    }

    const email = authUser.email?.toLowerCase();
    if (!email) {
      return NextResponse.redirect(new URL("/?auth_error=email_missing", origin));
    }

    // Recovery → send straight to set-password page. Skip the DB-row
    // create/update below because this isn't a signup.
    if (isRecovery || nextParam === "/update-password") {
      return NextResponse.redirect(new URL("/update-password", origin));
    }

    // Pull identity fields out of Supabase's `user_metadata`. Google's
    // userinfo returns `given_name`, `family_name`, `name`, `email`,
    // `picture`; Supabase mirrors them here verbatim.
    const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
    const metaStr = (key: string) =>
      typeof meta[key] === "string" ? (meta[key] as string).trim() : "";
    const givenName = metaStr("given_name") || metaStr("first_name");
    const familyName = metaStr("family_name") || metaStr("last_name");
    const fullNameMeta =
      metaStr("full_name") ||
      metaStr("name") ||
      [givenName, familyName].filter(Boolean).join(" ").trim() ||
      email.split("@")[0];

    // Find our DB row. Prefer authUserId; fall back to email so a legacy
    // user returning after a password reset gets linked up.
    let user = await prisma.user.findUnique({
      where: { authUserId: authUser.id },
      include: { candidate: true, employer: true },
    });

    if (!user) {
      const byEmail = await prisma.user.findUnique({
        where: { email },
        include: { candidate: true, employer: true },
      });
      if (byEmail) {
        user = await prisma.user.update({
          where: { id: byEmail.id },
          data: {
            authUserId: authUser.id,
            firstName: byEmail.firstName ?? (givenName || null),
            lastName: byEmail.lastName ?? (familyName || null),
          },
          include: { candidate: true, employer: true },
        });
      }
    }

    // Fresh signup via OAuth — no DB row yet. Create a shell User.
    if (!user) {
      user = await prisma.user.create({
        data: {
          fullName: fullNameMeta,
          firstName: givenName || null,
          lastName: familyName || null,
          email,
          authUserId: authUser.id,
          role: null,
        } as any,
        include: { candidate: true, employer: true },
      });
    }

    let nextRoute = nextParam ?? resolvePostAuthRoute({
      role: user.role,
      candidate: user.candidate,
      employer: user.employer,
    });

    // Role not picked yet → carry the landing page the user signed up from
    // (cookie set by LandingShell) so the role picker preselects it.
    if (nextRoute === "/onboarding") {
      const originRole = parseSignupRoleOrigin(
        readCookie(request.headers.get("cookie"), SIGNUP_ROLE_ORIGIN_COOKIE),
      );
      if (originRole) nextRoute = `/onboarding?role=${originRole}`;
    }

    return NextResponse.redirect(new URL(nextRoute, origin));
  } catch (error) {
    logApiError(context, error);
    return NextResponse.redirect(new URL("/?auth_error=callback_failed", url.origin));
  }
}
