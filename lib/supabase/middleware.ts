import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * How long before access_token expiry to proactively refresh, in seconds.
 * Supabase tokens are 1h by default; refreshing within the final 5 minutes
 * keeps them rolling without blocking navigation otherwise.
 */
const REFRESH_WINDOW_SECONDS = 5 * 60;

/**
 * Path prefixes that require an authenticated user. Visiting any of these
 * without a valid Supabase auth cookie gets redirected to "/" at the edge
 * — no need for the route's server layout to do its own auth check, which
 * lets onboarding/dashboard layouts stay free of `cookies()` and become
 * statically renderable / edge-cacheable.
 */
const PROTECTED_PREFIXES = ["/onboarding", "/dashboard"];

/**
 * Cheap local decode of a Supabase access token's `exp` claim. Returns null
 * if the cookie is missing or malformed — we fall back to `getUser()` in
 * that case.
 */
function getAccessTokenExpiry(cookieValue: string | undefined): number | null {
  if (!cookieValue) return null;

  // @supabase/ssr stores the session as a JSON array in a single cookie, or
  // may split across `.0` / `.1` suffixed cookies. The value we care about
  // is inside a JSON payload that starts with `base64-` prefix.
  try {
    let raw = cookieValue;
    if (raw.startsWith("base64-")) {
      raw = Buffer.from(raw.slice(7), "base64").toString("utf8");
    }
    const parsed = JSON.parse(raw) as { access_token?: string; expires_at?: number };
    if (typeof parsed.expires_at === "number") {
      return parsed.expires_at;
    }
    const token = parsed.access_token;
    if (typeof token !== "string") return null;
    const [, payloadB64] = token.split(".");
    if (!payloadB64) return null;
    const payload = JSON.parse(
      Buffer.from(payloadB64.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"),
    ) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Refreshes the Supabase session cookies on page navigations and gates
 * protected routes. Two responsibilities:
 *
 *   1. Auth gate: if the request targets `/onboarding` or `/dashboard` and
 *      there's no valid auth cookie (missing or expired token, decoded
 *      locally), redirect to `/`. This replaces the per-layout
 *      `fetchOnboardingSession()` redirect so onboarding step layouts can
 *      stay static and step navigations skip the server round-trip.
 *
 *   2. Cookie refresh: when the access_token is within `REFRESH_WINDOW_SECONDS`
 *      of expiry, call `supabase.auth.getUser()` to roll it. Skipped when the
 *      token is comfortably valid — the common case.
 */
export async function updateSupabaseSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return response;
  }

  // Find the Supabase session cookie. @supabase/ssr picks a name like
  // `sb-<project-ref>-auth-token` — grep by prefix so a project-ref change
  // doesn't break this.
  const sessionCookie = request.cookies.getAll().find(
    (cookie) => cookie.name.startsWith("sb-") && cookie.name.endsWith("-auth-token"),
  );
  const expiresAt = getAccessTokenExpiry(sessionCookie?.value);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const tokenValid = expiresAt !== null && expiresAt - nowSeconds > 0;

  // Edge auth gate. We check expiry locally rather than calling Supabase
  // because the API routes still validate JWT signatures via `getUser()`
  // before any data work; the middleware check is for routing UX, not
  // authorization.
  if (!tokenValid && isProtectedPath(request.nextUrl.pathname)) {
    const redirectUrl = new URL("/", request.url);
    return NextResponse.redirect(redirectUrl);
  }

  if (expiresAt !== null && expiresAt - nowSeconds > REFRESH_WINDOW_SECONDS) {
    // Token is still comfortably valid — skip the Supabase round trip.
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  await supabase.auth.getUser();

  return response;
}
