import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { recalculateCandidateMatches } from "@/lib/match-service";
import { prisma } from "@/lib/prisma";
import { candidateOnboardingSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile not found" }, { status: 404 });
  }

  return NextResponse.json({ candidate: auth.user.candidate });
}

export async function PATCH(request: Request) {
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile not found" }, { status: 404 });
  }

  const parsed = await parseBody(request, candidateOnboardingSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const data = parsed.data;
    const updated = await prisma.candidateProfile.update({
      where: { id: auth.user.candidate.id },
      data,
    });

    await recalculateCandidateMatches(prisma, updated.id);

    return NextResponse.json({ candidate: updated });
  } catch (error) {
    console.error("PATCH /api/onboarding/candidate failed", error);
    return serverErrorResponse();
  }
}
