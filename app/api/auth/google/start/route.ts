import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";

export const runtime = "nodejs";

const GOOGLE_OAUTH_COOKIE = "clever_google_oauth";

type OAuthStatePayload = {
  state: string;
  role: UserRole;
  intent: "signin" | "signup";
  createdAt: number;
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

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/auth/google/start");
  try {
    const baseUrl = resolveBaseUrl(request);
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return redirectWithError(baseUrl, "google_config_missing");
    }

    const { searchParams } = new URL(request.url);
    const requestedRole = searchParams.get("role");
    const requestedIntent = searchParams.get("intent");

    const role =
      requestedRole === UserRole.EMPLOYER
        ? UserRole.EMPLOYER
        : UserRole.CANDIDATE;
    const intent = requestedIntent === "signin" ? "signin" : "signup";
    const state = crypto.randomUUID();

    const oauthState: OAuthStatePayload = {
      state,
      role,
      intent,
      createdAt: Date.now(),
    };

    const redirectUri = `${baseUrl}/api/auth/google/callback`;
    const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    googleAuthUrl.searchParams.set("client_id", clientId);
    googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
    googleAuthUrl.searchParams.set("response_type", "code");
    googleAuthUrl.searchParams.set("scope", "openid email profile");
    googleAuthUrl.searchParams.set("state", state);
    googleAuthUrl.searchParams.set("prompt", "select_account");

    const response = NextResponse.redirect(googleAuthUrl);
    response.cookies.set(
      GOOGLE_OAUTH_COOKIE,
      Buffer.from(JSON.stringify(oauthState)).toString("base64url"),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 10,
      },
    );

    return response;
  } catch (error) {
    logApiError(context, error);
    const baseUrl = resolveBaseUrl(request);
    return redirectWithError(baseUrl, "google_start_failed");
  }
}
