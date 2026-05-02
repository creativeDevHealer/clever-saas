import { cache } from "react";
import { NextResponse } from "next/server";
import type { SubscriptionType } from "@prisma/client";

import type { UserRole } from "./user-role";
import { prisma } from "./prisma";
import { createSupabaseServerClient } from "./supabase/server";

const SESSION_CACHE_TTL_MS = 30_000;

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole | null;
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
const globalForCache = globalThis as unknown as { __cleverSessionCache?: Map<string, CacheEntry> };
const sessionCache: Map<string, CacheEntry> =
  globalForCache.__cleverSessionCache ?? new Map<string, CacheEntry>();
if (process.env.NODE_ENV !== "production") {
  globalForCache.__cleverSessionCache = sessionCache;
}

const USER_SELECT = {
  id: true,
  email: true,
  role: true,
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
 * Clear cached user lookup. Call this whenever the User row is mutated so the
 * next `requireSession()` sees the fresh state.
 */
export function invalidateSessionCache(authUserId: string): void {
  sessionCache.delete(authUserId);
}

/**
 * Read the authenticated Supabase user, if any. Returns just the auth user —
 * no DB lookup. Use `requireSession()` when you need the full profile.
 *
 * Wrapped with `react.cache` so repeated calls during the same request only
 * hit Supabase's auth server once — important because `requireSession()` is
 * called by multiple guards per request (layout + route handler, etc.).
 */
export const getSupabaseUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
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

  const user = await fetchSessionUserByAuthId(authUser.id);
  if (!user) {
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
