import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/candidate/favorites");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get("jobId");

    if (jobId) {
      const favorite = await prisma.candidateJobFavorite.findUnique({
        where: {
          candidateId_jobId: {
            candidateId: auth.user.candidate.id,
            jobId,
          },
        },
        select: { id: true },
      });

      return NextResponse.json({ favorited: Boolean(favorite) });
    }

    const favorites = await prisma.candidateJobFavorite.findMany({
      where: { candidateId: auth.user.candidate.id },
      select: {
        jobId: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      jobIds: favorites.map((favorite) => favorite.jobId),
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/candidate/favorites");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  try {
    const body = (await request.json()) as { jobId: string };
    const { jobId } = body;

    if (!jobId || typeof jobId !== "string") {
      return NextResponse.json({ error: "Job ID is required" }, { status: 400 });
    }

    const job = await prisma.jobPosting.findUnique({
      where: { id: jobId },
      select: { id: true },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    await prisma.candidateJobFavorite.upsert({
      where: {
        candidateId_jobId: {
          candidateId: auth.user.candidate.id,
          jobId,
        },
      },
      update: {},
      create: {
        candidateId: auth.user.candidate.id,
        jobId,
      },
    });

    return NextResponse.json({ favorited: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(request: Request) {
  const context = createApiRequestContext(request, "/api/candidate/favorites");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get("jobId");

    if (!jobId) {
      return NextResponse.json({ error: "Job ID is required" }, { status: 400 });
    }

    await prisma.candidateJobFavorite.deleteMany({
      where: {
        candidateId: auth.user.candidate.id,
        jobId,
      },
    });

    return NextResponse.json({ favorited: false });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
