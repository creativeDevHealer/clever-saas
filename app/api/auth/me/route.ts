import { NextResponse } from "next/server";

import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  const { user } = auth;

  const [userRow, candidate, employer] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { firstName: true, lastName: true },
    }),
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

  return NextResponse.json({
    user: {
      id: user.id,
      role: user.role,
      fullName: user.fullName,
      firstName: userRow?.firstName ?? null,
      lastName: userRow?.lastName ?? null,
      email: user.email,
      phone: user.phone,
    },
    candidate,
    employer,
  });
}
