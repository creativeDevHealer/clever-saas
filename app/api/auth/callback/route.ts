import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { prisma } from "@/lib/prisma";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function resolvePostAuthRoute(user: {
  role: UserRole | null;
  candidate: { onboardingCompleted: boolean; onboardingStep: number } | null;
  employer: { onboardingCompleted: boolean } | null;
}): string {
  if (!user.role) return "/onboarding";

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
 * Supabase OAuth + email-link callback. Exchanges the `code` query param for
 * a session, then routes the user to the right post-auth destination.
 *
 * For OAuth signups we create the matching `User` row on first callback so
 * the rest of the app (which keys off `User.authUserId`) has something to
 * find.
 */
export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/auth/callback");
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next");
  const origin = url.origin;

  if (!code) {
    return NextResponse.redirect(new URL("/?auth_error=missing_code", origin));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      logApiError(context, error, { phase: "exchange-code" });
      return NextResponse.redirect(new URL("/?auth_error=exchange_failed", origin));
    }

    const authUser = data.user;
    const email = authUser.email?.toLowerCase();
    if (!email) {
      return NextResponse.redirect(new URL("/?auth_error=email_missing", origin));
    }

    // Password recovery link → send user to set-password page.
    if (nextParam === "/update-password" || url.searchParams.get("type") === "recovery") {
      return NextResponse.redirect(new URL("/update-password", origin));
    }

    // Pull identity fields out of Supabase's `user_metadata`. Google's
    // userinfo returns `given_name`, `family_name`, `name`, `email`, `picture`;
    // Supabase mirrors them here verbatim.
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

    // Find our DB row. Prefer authUserId; fall back to email so that a
    // legacy user returning after a password reset gets linked up.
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
            // Backfill identity fields from the OAuth profile, but never
            // overwrite values the user already typed themselves.
            firstName: byEmail.firstName ?? (givenName || null),
            lastName: byEmail.lastName ?? (familyName || null),
          },
          include: { candidate: true, employer: true },
        });
      }
    }

    // Fresh signup via OAuth — no DB row yet. Create a shell User with
    // whatever identity fields Google gave us so onboarding step-2 can
    // pre-fill First/Last/Email.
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

    const nextRoute = nextParam ?? resolvePostAuthRoute({
      role: user.role,
      candidate: user.candidate,
      employer: user.employer,
    });

    return NextResponse.redirect(new URL(nextRoute, origin));
  } catch (error) {
    logApiError(context, error);
    return NextResponse.redirect(new URL("/?auth_error=callback_failed", url.origin));
  }
}
