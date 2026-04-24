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

const bodySchema = z.object({
  jobId: z.string().min(1),
  candidateId: z.string().min(1),
});

/**
 * Reversible "not relevant" marker. POST marks, DELETE unmarks. Idempotent
 * — repeating either verb is safe. Candidate is never notified (PRD).
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/candidates/not-relevant");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) return jsonError(context, 404, "Employer profile missing");

  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const { jobId, candidateId } = parsed.data;

  try {
    // Ensure the job belongs to this employer.
    const job = await prisma.jobPosting.findFirst({
      where: { id: jobId, employerId: auth.user.employer.id },
      select: { id: true },
    });
    if (!job) return jsonError(context, 404, "Job not found");

    await (prisma as any).employerCandidateNotRelevant.upsert({
      where: {
        employerId_candidateId_jobId: {
          employerId: auth.user.employer.id,
          candidateId,
          jobId,
        },
      },
      update: {},
      create: {
        employerId: auth.user.employer.id,
        candidateId,
        jobId,
      },
    });
    return NextResponse.json({ notRelevant: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/candidates/not-relevant");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) return jsonError(context, 404, "Employer profile missing");

  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const { jobId, candidateId } = parsed.data;

  try {
    await (prisma as any).employerCandidateNotRelevant.deleteMany({
      where: { employerId: auth.user.employer.id, candidateId, jobId },
    });
    return NextResponse.json({ notRelevant: false });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
