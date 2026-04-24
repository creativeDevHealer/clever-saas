import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const bodySchema = z.object({ jobId: z.string().min(1) });

/**
 * Candidate flags a job as not relevant (reversible, no employer
 * notification). Used to push jobs to the bottom of recommendations and
 * disable the Apply action on invited jobs until untoggled.
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/candidate/jobs/not-relevant");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.candidate) return jsonError(context, 404, "Candidate profile missing");

  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const { jobId } = parsed.data;

  try {
    const job = await prisma.jobPosting.findUnique({
      where: { id: jobId },
      select: { id: true },
    });
    if (!job) return jsonError(context, 404, "Job not found");

    await (prisma as any).candidateJobNotRelevant.upsert({
      where: {
        candidateId_jobId: { candidateId: auth.user.candidate.id, jobId },
      },
      update: {},
      create: { candidateId: auth.user.candidate.id, jobId },
    });
    return NextResponse.json({ notRelevant: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(request: Request) {
  const context = createApiRequestContext(request, "/api/candidate/jobs/not-relevant");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.candidate) return jsonError(context, 404, "Candidate profile missing");

  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const { jobId } = parsed.data;

  try {
    await (prisma as any).candidateJobNotRelevant.deleteMany({
      where: { candidateId: auth.user.candidate.id, jobId },
    });
    return NextResponse.json({ notRelevant: false });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
