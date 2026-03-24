import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const GOOGLE_OAUTH_COOKIE = "clever_google_oauth";
const OAUTH_MAX_AGE_MS = 10 * 60 * 1000;

type OAuthStatePayload = {
  state: string;
  role: UserRole;
  intent: "signin" | "signup";
  createdAt: number;
};

type GoogleTokenResponse = {
  access_token?: string;
};

type GoogleUserInfo = {
  email?: string;
  name?: string;
};

function resolveBaseUrl(request: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";

  if (!host) {
    throw new Error("Cannot resolve request host");
  }

  return `${proto}://${host}`;
}

function clearOAuthCookie(response: NextResponse) {
  response.cookies.set(GOOGLE_OAUTH_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

function redirectWithError(baseUrl: string, code: string) {
  const response = NextResponse.redirect(
    new URL(`/?auth_error=${encodeURIComponent(code)}`, baseUrl),
  );
  clearOAuthCookie(response);
  return response;
}

function parseOAuthPayload(encoded: string | undefined): OAuthStatePayload | null {
  if (!encoded) {
    return null;
  }

  try {
    const json = Buffer.from(encoded, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as Partial<OAuthStatePayload>;
    if (
      !parsed.state ||
      !parsed.role ||
      !parsed.createdAt ||
      (parsed.intent !== "signin" && parsed.intent !== "signup")
    ) {
      return null;
    }
    return parsed as OAuthStatePayload;
  } catch {
    return null;
  }
}

function resolvePostAuthRoute(user: {
  role: UserRole;
  candidate: { onboardingCompleted: boolean; onboardingStep: number } | null;
  employer: { onboardingCompleted: boolean } | null;
}): string {
  if (user.role === UserRole.EMPLOYER) {
    if (!user.employer?.onboardingCompleted) {
      return "/onboarding/employer/step-2";
    }
    return "/dashboard/employer";
  }

  if (!user.candidate?.onboardingCompleted) {
    const step = user.candidate?.onboardingStep ?? 2;
    if (step >= 5) return "/onboarding/candidate/step-5";
    if (step === 4) return "/onboarding/candidate/step-4";
    if (step === 3) return "/onboarding/candidate/step-3";
    return "/onboarding/candidate/step-2";
  }

  return "/dashboard/candidate";
}

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/auth/google/callback");
  let baseUrl: string;
  try {
    baseUrl = resolveBaseUrl(request);
  } catch (error) {
    logApiError(context, error, { phase: "resolve-base-url" });
    return NextResponse.redirect(new URL("/", "http://localhost:3000"));
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError) {
    return redirectWithError(baseUrl, "google_access_denied");
  }
  if (!code || !state) {
    return redirectWithError(baseUrl, "google_missing_code");
  }

  const cookieStore = await cookies();
  const oauthPayload = parseOAuthPayload(
    cookieStore.get(GOOGLE_OAUTH_COOKIE)?.value,
  );

  if (!oauthPayload || oauthPayload.state !== state) {
    return redirectWithError(baseUrl, "google_invalid_state");
  }

  if (Date.now() - oauthPayload.createdAt > OAUTH_MAX_AGE_MS) {
    return redirectWithError(baseUrl, "google_state_expired");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return redirectWithError(baseUrl, "google_config_missing");
  }

  try {
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      return redirectWithError(baseUrl, "google_token_failed");
    }

    const tokenPayload = (await tokenResponse.json()) as GoogleTokenResponse;
    if (!tokenPayload.access_token) {
      return redirectWithError(baseUrl, "google_token_missing");
    }

    const profileResponse = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      },
    );

    if (!profileResponse.ok) {
      return redirectWithError(baseUrl, "google_profile_failed");
    }

    const profile = (await profileResponse.json()) as GoogleUserInfo;
    const normalizedEmail = profile.email?.toLowerCase().trim();
    if (!normalizedEmail) {
      return redirectWithError(baseUrl, "google_email_missing");
    }

    let user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        candidate: true,
        employer: true,
      },
    });

    if (!user) {
      const passwordHash = await bcrypt.hash(
        `${crypto.randomUUID()}-${crypto.randomUUID()}`,
        10,
      );
      const displayName =
        profile.name?.trim() || normalizedEmail.split("@")[0] || "Clever User";

      user = await prisma.user.create({
        data: {
          fullName: displayName,
          email: normalizedEmail,
          passwordHash,
          role: oauthPayload.role,
          candidate:
            oauthPayload.role === UserRole.CANDIDATE
              ? {
                create: {
                  onboardingStep: 1,
                  onboardingCompleted: false,
                },
              }
              : undefined,
          employer:
            oauthPayload.role === UserRole.EMPLOYER
              ? {
                create: {
                  onboardingCompleted: false,
                  postingDurationWeeks: 2,
                  postingPackageSize: 0,
                  subscription: {
                    create: {
                      active: false,
                      planType: "BASIC",
                      tokensRemaining: 0,
                      durationWeeks: 2,
                    },
                  },
                },
              }
              : undefined,
        },
        include: {
          candidate: true,
          employer: true,
        },
      });
    }

    let nextRoute: string;

    if (!user.role) {
      // User doesn't have a role set, redirect to onboarding to select one
      nextRoute = "/onboarding";
    } else {
      nextRoute = resolvePostAuthRoute({
        role: user.role,
        candidate: user.candidate,
        employer: user.employer,
      });

      if (oauthPayload.intent === "signup") {
        if (user.role === UserRole.EMPLOYER && !user.employer?.onboardingCompleted) {
          nextRoute = "/onboarding?role=employer";
        }
        if (user.role === UserRole.CANDIDATE && !user.candidate?.onboardingCompleted) {
          nextRoute = "/onboarding?role=candidate";
        }
      }
    }

    const response = NextResponse.redirect(new URL(nextRoute, baseUrl));
    await setSessionCookie(response, {
      uid: user.id,
      role: user.role,
    });
    clearOAuthCookie(response);
    return response;
  } catch (error) {
    logApiError(context, error, { phase: "oauth-callback" });
    return redirectWithError(baseUrl, "google_callback_failed");
  }
}
