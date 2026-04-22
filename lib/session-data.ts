import { cache } from "react";

import { prisma } from "./prisma";
import { getSupabaseUser } from "./auth";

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
  };
  candidate: Record<string, unknown> | null;
  employer: Record<string, unknown> | null;
};

/**
 * Server-side equivalent of GET /api/auth/me. Layouts call this once per
 * request and pass the payload to <SessionProvider>; client descendants read
 * from the provider instead of each issuing their own `/api/auth/me` fetch.
 *
 * Wrapped with react.cache so multiple callers in the same request (layout
 * + nested layout) only hit the DB once.
 */
export const fetchFullSession = cache(async (): Promise<FullSessionPayload | null> => {
  const authUser = await getSupabaseUser();
  if (!authUser) return null;

  const user = await prisma.user.findUnique({
    where: { authUserId: authUser.id },
    select: {
      id: true,
      role: true,
      fullName: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      candidate: { select: { id: true } },
      employer: { select: { id: true } },
    },
  });

  if (!user) return null;

  const [candidate, employer] = await Promise.all([
    user.candidate
      ? prisma.candidateProfile.findUnique({ where: { id: user.candidate.id } })
      : Promise.resolve(null),
    user.employer
      ? prisma.employerProfile.findUnique({
          where: { id: user.employer.id },
          include: { subscription: true },
        })
      : Promise.resolve(null),
  ]);

  return {
    user: {
      id: user.id,
      role: user.role,
      fullName: user.fullName,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
    },
    candidate: candidate as Record<string, unknown> | null,
    employer: employer as Record<string, unknown> | null,
  };
});
