import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { recalculateCandidateMatches } from "@/lib/match-service";
import { prisma } from "@/lib/prisma";
import { candidateOnboardingSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/onboarding/candidate");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return jsonError(context, 404, "Candidate profile not found");
  }

  try {
    return NextResponse.json({ candidate: auth.user.candidate });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request) {
  const context = createApiRequestContext(request, "/api/onboarding/candidate");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return jsonError(context, 404, "Candidate profile not found");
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
    logApiError(context, error);
    return serverErrorResponse();
  }
}
