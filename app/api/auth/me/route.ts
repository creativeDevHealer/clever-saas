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

  return NextResponse.json({
    user: {
      id: user.id,
      role: user.role,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
    },
    candidate,
    employer,
  });
}
