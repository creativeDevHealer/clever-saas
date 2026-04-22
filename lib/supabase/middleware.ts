import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * How long before access_token expiry to proactively refresh, in seconds.
 * Supabase tokens are 1h by default; refreshing within the final 5 minutes
 * keeps them rolling without blocking navigation otherwise.
 */
const REFRESH_WINDOW_SECONDS = 5 * 60;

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

/**
 * Refreshes the Supabase session cookies on page navigations. Historically
 * this called `supabase.auth.getUser()` unconditionally — a 400–500ms round
 * trip to Sydney in dev that ran on every navigation. We now short-circuit
 * when the access_token is still valid for more than 5 minutes, which is the
 * common case.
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
  if (expiresAt !== null) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (expiresAt - nowSeconds > REFRESH_WINDOW_SECONDS) {
      // Token is still comfortably valid — skip the Supabase round trip.
      return response;
    }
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
