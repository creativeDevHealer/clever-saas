import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import {
  createApiRequestContext,
  jsonError,
  logApiError,
} from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { favoriteCandidateSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/favorites");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const candidateId = searchParams.get("candidateId");

    if (candidateId) {
      const favorite = await prisma.employerCandidateFavorite.findUnique({
        where: {
          employerId_candidateId: {
            employerId: auth.user.employer.id,
            candidateId,
          },
        },
        select: { id: true },
      });

      return NextResponse.json({ shortlisted: Boolean(favorite) });
    }

    const favorites = await prisma.employerCandidateFavorite.findMany({
      where: { employerId: auth.user.employer.id },
      select: {
        candidateId: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      candidateIds: favorites.map((favorite) => favorite.candidateId),
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/favorites");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const parsed = await parseBody(request, favoriteCandidateSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const candidate = await prisma.candidateProfile.findUnique({
      where: { id: parsed.data.candidateId },
      select: { id: true, onboardingCompleted: true },
    });

    if (!candidate || !candidate.onboardingCompleted) {
      return jsonError(context, 404, "Candidate not found.");
    }

    await prisma.employerCandidateFavorite.upsert({
      where: {
        employerId_candidateId: {
          employerId: auth.user.employer.id,
          candidateId: parsed.data.candidateId,
        },
      },
      update: {},
      create: {
        employerId: auth.user.employer.id,
        candidateId: parsed.data.candidateId,
      },
    });

    return NextResponse.json({ shortlisted: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/favorites");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const parsed = await parseBody(request, favoriteCandidateSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    await prisma.employerCandidateFavorite.deleteMany({
      where: {
        employerId: auth.user.employer.id,
        candidateId: parsed.data.candidateId,
      },
    });

    return NextResponse.json({ shortlisted: false });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

