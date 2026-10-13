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

/**
 * Reassemble a session cookie that `@supabase/ssr` split into
 * `sb-<ref>-auth-token.0`, `.1`, ... chunks (mirrors its `combineChunks`:
 * contiguous indices starting at 0, concatenated in order). Returns
 * undefined when there are no chunks or the sequence has a gap at 0.
 */
function reassembleChunkedAuthCookie(
  cookies: Array<{ name: string; value: string }>,
): string | undefined {
  const chunksByBase = new Map<string, Map<number, string>>();
  for (const cookie of cookies) {
    const match = /^(sb-.+-auth-token)\.(\d+)$/.exec(cookie.name);
    if (!match) continue;
    const chunks = chunksByBase.get(match[1]) ?? new Map<number, string>();
    chunks.set(Number(match[2]), cookie.value);
    chunksByBase.set(match[1], chunks);
  }
  // Only trust an unambiguous single session cookie family.
  if (chunksByBase.size !== 1) return undefined;
  const [chunks] = chunksByBase.values();
  const parts: string[] = [];
  for (let i = 0; chunks.has(i); i += 1) {
    parts.push(chunks.get(i) as string);
  }
  if (parts.length === 0 || parts.length !== chunks.size) return undefined;
  return parts.join("");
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
 *      there is no Supabase auth cookie at all, redirect to `/`. We
 *      deliberately do NOT redirect when an auth cookie is present but
 *      its expiry can't be decoded locally — `@supabase/ssr` may split
 *      the session across `sb-<ref>-auth-token.0` / `.1` chunks that
 *      can't be parsed individually. The full Supabase client (used in
 *      API routes and dashboard layouts) handles those correctly, so we
 *      let those requests through.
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

  // Any cookie matching `sb-*` and containing `auth-token` counts — this
  // includes the unsplit form (`sb-<ref>-auth-token`) and chunked forms
  // (`sb-<ref>-auth-token.0`, `.1`, ...). For the unsplit case we can also
  // decode the expiry; for the chunked case we can only confirm presence.
  const allCookies = request.cookies.getAll();
  const hasAnyAuthCookie = allCookies.some(
    (cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"),
  );
  const unsplitAuthCookie = allCookies.find(
    (cookie) => cookie.name.startsWith("sb-") && cookie.name.endsWith("-auth-token"),
  );
  const unsplitExpiresAt = getAccessTokenExpiry(unsplitAuthCookie?.value);
  // Chunked sessions are reassembled so the expiry can be read for them too
  // — otherwise every request with a large (chunked) session paid a
  // Supabase `getUser()` round trip. Used ONLY to decide whether a refresh
  // is needed; the redirect decision below keeps its original inputs.
  const expiresAt =
    unsplitExpiresAt ??
    (unsplitAuthCookie ? null : getAccessTokenExpiry(reassembleChunkedAuthCookie(allCookies)));
  const nowSeconds = Math.floor(Date.now() / 1000);

  // Edge auth gate. We can confidently redirect only when there's NO auth
  // cookie at all, or when we can decode the expiry and it's clearly past.
  // If a cookie is present but unparseable (chunked), let the request through
  // — the API routes and dashboard layout still validate via `getUser()`.
  const definitelyExpired = unsplitExpiresAt !== null && unsplitExpiresAt - nowSeconds <= 0;
  const definitelyUnauthenticated = !hasAnyAuthCookie || definitelyExpired;
  if (definitelyUnauthenticated && isProtectedPath(request.nextUrl.pathname)) {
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
