import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/**
 * List invites received by the currently-signed-in candidate. Filters out
 * invites the candidate has already converted into an Application — per
 * PRD, those move from Invites mode to Applied mode. Also marks which
 * invited jobs the candidate has flagged as "not relevant" so the UI can
 * disable the Apply action.
 */
export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/candidate/invites");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.candidate) return jsonError(context, 404, "Candidate profile missing");
  const candidateId = auth.user.candidate.id;

  try {
    const [invites, applications, notRelevant] = await Promise.all([
      (prisma as any).invitation.findMany({
        where: { candidateId },
        include: {
          job: {
            select: {
              id: true,
              title: true,
              company: true,
              jobRegion: true,
              salesInteractionFormat: true,
              employmentType: true,
              baseSalary: true,
              averageTotalCompensation: true,
              postedAt: true,
              status: true,
              employer: {
                select: { companyName: true, logoUrl: true, companyAnonymous: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.application.findMany({
        where: { candidateId },
        select: { jobId: true },
      }),
      (prisma as any).candidateJobNotRelevant.findMany({
        where: { candidateId },
        select: { jobId: true },
      }),
    ]);

    const appliedJobIds = new Set(
      (applications as Array<{ jobId: string }>).map((a) => a.jobId),
    );
    const notRelevantJobIds = new Set(
      (notRelevant as Array<{ jobId: string }>).map((n) => n.jobId),
    );

    // Per PRD: once the candidate applies from an invite, the invite
    // disappears from Invites mode and appears in Applied mode instead.
    const filtered = (invites as Array<{ jobId: string }>).filter(
      (inv) => !appliedJobIds.has(inv.jobId),
    );

    const rows = filtered.map((inv: any) => ({
      id: inv.id,
      jobId: inv.jobId,
      note: inv.note,
      createdAt: inv.createdAt,
      notRelevant: notRelevantJobIds.has(inv.jobId),
      job: inv.job,
    }));

    return NextResponse.json({ invites: rows });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
