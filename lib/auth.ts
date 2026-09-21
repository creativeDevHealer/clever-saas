import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import type { SubscriptionType, UserStatus } from "@prisma/client";

import type { UserRole } from "./user-role";
import { resolveImpersonation } from "./impersonation";
import { prisma } from "./prisma";
import { createSupabaseServerClient } from "./supabase/server";

const SESSION_CACHE_TTL_MS = 30_000;
const AUTH_USER_CACHE_TTL_MS = 30_000;

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole | null;
  status: UserStatus;
  fullName: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  authUserId: string | null;
  candidate: {
    id: string;
    onboardingCompleted: boolean;
    onboardingStep: number;
  } | null;
  employer: {
    id: string;
    onboardingCompleted: boolean;
    subscription: {
      active: boolean;
      planType: SubscriptionType;
    } | null;
  } | null;
};

type CacheEntry = {
  expiresAt: number;
  promise: Promise<SessionUser | null>;
};

// Persist across HMR reloads in dev to avoid cache thrash on file edits.
const globalForCache = globalThis as unknown as {
  __cleverSessionCache?: Map<string, CacheEntry>;
  __cleverAuthUserCache?: Map<string, AuthUserCacheEntry>;
};
const sessionCache: Map<string, CacheEntry> =
  globalForCache.__cleverSessionCache ?? new Map<string, CacheEntry>();
if (process.env.NODE_ENV !== "production") {
  globalForCache.__cleverSessionCache = sessionCache;
}

type AuthUserCacheEntry = {
  expiresAt: number;
  promise: Promise<User | null>;
};

const authUserCache: Map<string, AuthUserCacheEntry> =
  globalForCache.__cleverAuthUserCache ?? new Map<string, AuthUserCacheEntry>();
if (process.env.NODE_ENV !== "production") {
  globalForCache.__cleverAuthUserCache = authUserCache;
}

const USER_SELECT = {
  id: true,
  email: true,
  role: true,
  status: true,
  fullName: true,
  firstName: true,
  lastName: true,
  phone: true,
  authUserId: true,
  candidate: {
    select: {
      id: true,
      onboardingCompleted: true,
      onboardingStep: true,
    },
  },
  employer: {
    select: {
      id: true,
      onboardingCompleted: true,
      subscription: {
        select: {
          active: true,
          planType: true,
        },
      },
    },
  },
} as const;

export function fetchSessionUserByAuthId(authUserId: string): Promise<SessionUser | null> {
  const now = Date.now();
  const cached = sessionCache.get(authUserId);
  if (cached && cached.expiresAt > now) {
    return cached.promise;
  }

  const promise = prisma.user
    .findUnique({
      where: { authUserId },
      select: USER_SELECT,
    })
    .then((u) => (u as SessionUser | null))
    .catch((err) => {
      sessionCache.delete(authUserId);
      throw err;
    });

  sessionCache.set(authUserId, { expiresAt: now + SESSION_CACHE_TTL_MS, promise });
  return promise;
}

/**
 * Load a user by primary key, for view-as-user (PRD §12). Deliberately
 * uncached: impersonation is rare, short-lived and read-only, so the
 * simplicity of always reading fresh beats another cache to invalidate.
 */
export function fetchSessionUserById(userId: string): Promise<SessionUser | null> {
  return prisma.user
    .findUnique({ where: { id: userId }, select: USER_SELECT })
    .then((u) => u as SessionUser | null);
}

/**
 * Clear cached user lookup. Call this whenever the User row is mutated so the
 * next `requireSession()` sees the fresh state.
 */
export function invalidateSessionCache(authUserId: string): void {
  sessionCache.delete(authUserId);
}

/**
 * Build a cache key from the Supabase auth cookies. Supabase stores the
 * access/refresh token under `sb-<project-ref>-auth-token` (sometimes split
 * into multiple chunks). Concatenating those values gives us a key that
 * naturally rotates when the token is refreshed and disappears when the user
 * logs out, without us having to parse the JWT.
 */
async function readAuthCookieKey(): Promise<string | null> {
  try {
    const store = await cookies();
    const parts = store
      .getAll()
      .filter((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => `${c.name}=${c.value}`);
    if (parts.length === 0) return null;
    return parts.join("|");
  } catch {
    return null;
  }
}

function fetchSupabaseUserUncached(): Promise<User | null> {
  return createSupabaseServerClient()
    .then((supabase) => supabase.auth.getUser())
    .then(({ data, error }) => (error || !data.user ? null : data.user));
}

/**
 * Read the authenticated Supabase user, if any. Returns just the auth user —
 * no DB lookup. Use `requireSession()` when you need the full profile.
 *
 * Two layers of caching:
 *   1. `react.cache` — dedupes calls within a single request (layout + route
 *      handler hitting `requireSession()` only triggers one lookup).
 *   2. In-memory `authUserCache` keyed by the Supabase auth cookie value —
 *      avoids re-validating the JWT against Supabase's auth server on every
 *      navigation. The cookie value rotates on token refresh and disappears
 *      on logout, so the cache key invalidates itself naturally. TTL is
 *      30s as a backstop against revocation.
 */
export const getSupabaseUser = cache(async (): Promise<User | null> => {
  const cookieKey = await readAuthCookieKey();
  if (!cookieKey) {
    // No auth cookie present — short-circuit without hitting Supabase.
    return null;
  }

  const now = Date.now();
  const cached = authUserCache.get(cookieKey);
  if (cached && cached.expiresAt > now) {
    return cached.promise;
  }

  const promise = fetchSupabaseUserUncached().catch((err) => {
    authUserCache.delete(cookieKey);
    throw err;
  });

  authUserCache.set(cookieKey, { expiresAt: now + AUTH_USER_CACHE_TTL_MS, promise });
  return promise;
});

/**
 * Guard for API route handlers. Returns `{ user }` on success, or
 * `{ error: "UNAUTHORIZED" | "FORBIDDEN" }` so callers can return the right
 * response.
 */
export async function requireSession(allowedRoles?: UserRole[]) {
  const authUser = await getSupabaseUser();
  if (!authUser) {
    return { error: "UNAUTHORIZED" as const };
  }

  const realUser = await fetchSessionUserByAuthId(authUser.id);
  if (!realUser) {
    return { error: "UNAUTHORIZED" as const };
  }

  // View-as-user (PRD §12). Only an admin can hold a session, and only
  // their own — see lib/impersonation.ts. Writes are refused for the whole
  // session in proxy.ts, so callers get a normal-looking session here and
  // don't each need to remember to check.
  const impersonation = await resolveImpersonation(realUser.id, realUser.role);
  if (impersonation) {
    const target = await fetchSessionUserById(impersonation.targetUserId);
    if (target) {
      if (allowedRoles && (!target.role || !allowedRoles.includes(target.role))) {
        return { error: "FORBIDDEN" as const };
      }
      return { user: target, impersonation };
    }
  }

  const user = realUser;

  // Suspended and banned accounts stay authenticated with Supabase but are
  // refused everywhere. Callers already treat any non-UNAUTHORIZED error as
  // forbidden, so this needs no changes at call sites. Admin status
  // routes invalidate the session cache, so this takes effect promptly.
  // The two are kept distinct here only so messaging can differ later —
  // a ban is permanent (PRD §8.2), a suspension is expected to be lifted.
  if (user.status === "SUSPENDED") {
    return { error: "SUSPENDED" as const };
  }
  if (user.status === "BANNED") {
    return { error: "BANNED" as const };
  }
  // Unreachable in practice — deletion clears authUserId — but a deleted
  // row must never resolve to a session even if something relinks it.
  if (user.status === "DELETED") {
    return { error: "UNAUTHORIZED" as const };
  }

  if (allowedRoles) {
    if (!user.role || !allowedRoles.includes(user.role)) {
      return { error: "FORBIDDEN" as const };
    }
  }

  return { user };
}

export function unauthorizedResponse(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbiddenResponse(message = "Forbidden") {
  return NextResponse.json({ error: message }, { status: 403 });
}

/**
 * Admin-route variants with messages an admin can act on. The usual way an
 * admin hits these mid-session is another account signing in from a
 * different tab or window of the same browser — incognito windows all share
 * one cookie jar — which silently replaces the admin session while the
 * already-loaded panel page still looks signed in.
 */
export function adminUnauthorizedResponse(
  message = "Your admin session has ended. Reload the page and sign in again.",
) {
  return unauthorizedResponse(message);
}

export function adminForbiddenResponse(
  message = "This browser is no longer signed in as an admin - another account may have signed in from a different tab or window. Reload the page and sign in as an admin again.",
) {
  return forbiddenResponse(message);
}
