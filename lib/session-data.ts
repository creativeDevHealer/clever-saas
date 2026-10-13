import { cache } from "react";
import type { UserRole } from "@prisma/client";

import { prisma } from "./prisma";
import { fetchSessionUserByAuthId, getSupabaseUser } from "./auth";

/**
 * Shape consumed by the client-side <SessionProvider>. Mirrors the /api/auth/me
 * response so we can drop client fetches in favour of server-side hydration.
 */
export type FullSessionPayload = {
  user: {
    id: string;
    role: "CANDIDATE" | "EMPLOYER" | "ADMIN" | null;
    fullName: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
    phone: string | null;
    /**
     * ISO timestamp of when the guided product tour was first shown, or
     * null if never. Optional because the slim onboarding session omits it.
     */
    productTourSeenAt?: string | null;
  };
  candidate: Record<string, unknown> | null;
  employer: Record<string, unknown> | null;
};

/**
 * Extended payload used by server-side layouts. Includes the onboarding /
 * subscription fields needed for redirect checks without requiring a second
 * DB round trip. `toPayload()` derives the client-facing shape.
 */
export type DashboardSession = {
  authUserId: string;
  userId: string;
  role: UserRole | null;
  candidate: {
    id: string;
    onboardingCompleted: boolean;
    onboardingStep: number;
  } | null;
  employer: {
    id: string;
    onboardingCompleted: boolean;
  } | null;
  payload: FullSessionPayload;
};

/**
 * Server-side equivalent of GET /api/auth/me plus the layout-redirect fields.
 * Layouts call this once per request and pass `payload` to <SessionProvider>
 * while using the other fields for auth/redirect gates; client descendants
 * read from the provider instead of each issuing their own `/api/auth/me`
 * fetch.
 *
 * Wrapped with react.cache so multiple callers in the same request only hit
 * the DB once.
 */
export const fetchDashboardSession = cache(async (): Promise<DashboardSession | null> => {
  const authUser = await getSupabaseUser();
  if (!authUser) return null;

  const user = await prisma.user.findUnique({
    where: { authUserId: authUser.id },
    select: {
      id: true,
      role: true,
      status: true,
      fullName: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      candidate: { select: { id: true } },
      employer: { select: { id: true } },
    },
  });

  // Suspended accounts get no session — layouts treat this exactly like
  // "not signed in" and redirect away. Mirrors the requireSession() guard.
  if (!user || user.status === "SUSPENDED" || user.status === "BANNED") return null;

  const [candidateProfile, employerProfile, tourState] = await Promise.all([
    user.candidate
      ? prisma.candidateProfile.findUnique({ where: { id: user.candidate.id } })
      : Promise.resolve(null),
    user.employer
      ? prisma.employerProfile.findUnique({
          where: { id: user.employer.id },
          include: { subscription: true },
        })
      : Promise.resolve(null),
    // Read separately (in parallel, so no extra latency) and fail-soft: if
    // the `productTourSeenAt` migration hasn't been applied to this DB yet,
    // the dashboard must still load — the client then falls back to its
    // localStorage flag.
    prisma.user
      .findUnique({ where: { id: user.id }, select: { productTourSeenAt: true } })
      .catch(() => null),
  ]);

  return {
    authUserId: authUser.id,
    userId: user.id,
    role: user.role,
    candidate: candidateProfile
      ? {
          id: candidateProfile.id,
          onboardingCompleted: candidateProfile.onboardingCompleted,
          onboardingStep: candidateProfile.onboardingStep,
        }
      : null,
    employer: employerProfile
      ? {
          id: employerProfile.id,
          onboardingCompleted: employerProfile.onboardingCompleted,
        }
      : null,
    payload: {
      user: {
        id: user.id,
        role: user.role,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        productTourSeenAt: tourState?.productTourSeenAt?.toISOString() ?? null,
      },
      candidate: candidateProfile as Record<string, unknown> | null,
      employer: employerProfile as Record<string, unknown> | null,
    },
  };
});

/**
 * Back-compat alias — existing call sites that just want the client payload.
 */
export async function fetchFullSession(): Promise<FullSessionPayload | null> {
  const session = await fetchDashboardSession();
  return session?.payload ?? null;
}

/**
 * Slim session fetch for the onboarding flow. The onboarding layouts only
 * read `role`, `candidate.onboardingCompleted`/`onboardingStep`, and
 * `employer.onboardingCompleted` for redirect logic, plus the basic user
 * fields (firstName/lastName/email/phone/fullName) consumed by step pages
 * via `useSession`.
 *
 * Reuses `fetchSessionUserByAuthId` which has a 30s in-memory cache keyed by
 * authUserId — so navigations between steps within that window skip the DB
 * round-trip entirely, and onboarding API mutations call `invalidateSessionCache`
 * to keep the cache honest.
 */
export const fetchOnboardingSession = cache(async (): Promise<DashboardSession | null> => {
  const authUser = await getSupabaseUser();
  if (!authUser) return null;

  const user = await fetchSessionUserByAuthId(authUser.id);
  // Same suspension gate as fetchDashboardSession / requireSession.
  if (!user || user.status === "SUSPENDED" || user.status === "BANNED") return null;

  return {
    authUserId: authUser.id,
    userId: user.id,
    role: user.role,
    candidate: user.candidate
      ? {
          id: user.candidate.id,
          onboardingCompleted: user.candidate.onboardingCompleted,
          onboardingStep: user.candidate.onboardingStep,
        }
      : null,
    employer: user.employer
      ? {
          id: user.employer.id,
          onboardingCompleted: user.employer.onboardingCompleted,
        }
      : null,
    payload: {
      user: {
        id: user.id,
        role: user.role,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
      },
      candidate: null,
      employer: null,
    },
  };
});
