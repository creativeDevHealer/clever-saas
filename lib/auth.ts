import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { jwtVerify, SignJWT } from "jose";
import type { SubscriptionType } from "@prisma/client";
import type { UserRole } from "./user-role";

import { prisma } from "./prisma";

const COOKIE_NAME = "clever_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_CACHE_TTL_MS = 30_000;

type SessionPayload = {
  uid: string;
  role: UserRole | null;
};

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole | null;
  fullName: string;
  phone: string | null;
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

function fetchSessionUser(uid: string): Promise<SessionUser | null> {
  const now = Date.now();
  const cached = sessionCache.get(uid);
  if (cached && cached.expiresAt > now) {
    return cached.promise;
  }

  const promise = prisma.user
    .findUnique({
      where: { id: uid },
      select: {
        id: true,
        email: true,
        role: true,
        fullName: true,
        phone: true,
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
      },
    })
    .then((u) => (u as SessionUser | null))
    .catch((err) => {
      // Don't cache failures.
      sessionCache.delete(uid);
      throw err;
    });

  sessionCache.set(uid, { expiresAt: now + SESSION_CACHE_TTL_MS, promise });
  return promise;
}

export function invalidateSessionCache(uid: string): void {
  sessionCache.delete(uid);
}

function getSecret() {
  const value = process.env.AUTH_SECRET;
  if (!value) {
    throw new Error("Missing AUTH_SECRET environment variable.");
  }
  return new TextEncoder().encode(value);
}

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret());
}

export async function decodeSessionToken(token: string) {
  try {
    const verified = await jwtVerify(token, getSecret());
    const data = verified.payload as Partial<SessionPayload>;
    if (!data.uid) {
      return null;
    }
    return data as SessionPayload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(response: NextResponse, payload: SessionPayload) {
  const token = await createSessionToken(payload);
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return decodeSessionToken(token);
}

export async function requireSession(allowedRoles?: UserRole[]) {
  const session = await getSession();
  if (!session) {
    return { error: "UNAUTHORIZED" as const };
  }

  if (allowedRoles) {
    if (!session.role || !allowedRoles.includes(session.role)) {
      return { error: "FORBIDDEN" as const };
    }
  }

  const user = await fetchSessionUser(session.uid);
  if (!user) {
    return { error: "UNAUTHORIZED" as const };
  }

  return { session, user };
}

export function unauthorizedResponse(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbiddenResponse(message = "Forbidden") {
  return NextResponse.json({ error: message }, { status: 403 });
}
