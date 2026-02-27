import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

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

export const runtime = "nodejs";

const reportSchema = z.object({
  targetType: z.enum(["CANDIDATE", "EMPLOYER", "JOB"]),
  targetId: z.string().min(1),
  reason: z.string().min(3).max(200),
  details: z.string().max(2000).optional().nullable(),
});

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/reports");
  const auth = await requireSession([UserRole.CANDIDATE, UserRole.EMPLOYER, UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  const parsed = await parseBody(request, reportSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { targetType, targetId, reason, details } = parsed.data;

  try {
    if (targetType === "JOB") {
      const job = await prisma.jobPosting.findUnique({ where: { id: targetId } });
      if (!job) {
        return jsonError(context, 404, "Job not found.");
      }
    }

    if (targetType === "EMPLOYER") {
      const employer = await prisma.employerProfile.findUnique({ where: { id: targetId } });
      if (!employer) {
        return jsonError(context, 404, "Employer not found.");
      }
    }

    if (targetType === "CANDIDATE") {
      const candidate = await prisma.candidateProfile.findUnique({ where: { id: targetId } });
      if (!candidate) {
        return jsonError(context, 404, "Candidate not found.");
      }
    }

    const report = await prisma.report.create({
      data: {
        reporterId: auth.user.id,
        targetType,
        targetJobId: targetType === "JOB" ? targetId : null,
        targetEmployerId: targetType === "EMPLOYER" ? targetId : null,
        targetCandidateId: targetType === "CANDIDATE" ? targetId : null,
        reason: reason.trim(),
        details: details?.trim() || null,
      },
    });

    return NextResponse.json({ reportId: report.id }, { status: 201 });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
