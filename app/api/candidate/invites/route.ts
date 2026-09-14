import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { visibleEmployerJobWhere } from "@/lib/account-visibility";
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
    const [invites, applications, notRelevant, favorites] = await Promise.all([
      (prisma as any).invitation.findMany({
        // Invites from suspended / banned / deleted employers are hidden.
        where: { candidateId, job: visibleEmployerJobWhere },
        include: {
          job: {
            select: {
              id: true,
              title: true,
              description: true,
              jobRegion: true,
              salesInteractionFormat: true,
              employmentType: true,
              baseSalary: true,
              averageTotalCompensation: true,
              languagesRequired: true,
              publishedAt: true,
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
      prisma.candidateJobFavorite.findMany({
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
    const favoritedJobIds = new Set(
      (favorites as Array<{ jobId: string }>).map((f) => f.jobId),
    );

    // Per PRD: once the candidate applies from an invite, the invite
    // disappears from Invites mode and appears in Applied mode instead.
    const filtered = (invites as Array<{ jobId: string }>).filter(
      (inv) => !appliedJobIds.has(inv.jobId),
    );

    // Pull match scores so the invite cards can show the match meter
    // (mirrors the recommended job card UX).
    const filteredJobIds = filtered.map((inv) => inv.jobId);
    const matches = filteredJobIds.length
      ? await prisma.candidateJobMatch.findMany({
          where: {
            candidateId,
            jobId: { in: filteredJobIds },
          },
          select: { jobId: true, scorePercent: true },
        })
      : [];
    const matchByJob = new Map<string, number>();
    for (const m of matches) matchByJob.set(m.jobId, m.scorePercent);

    const rows = filtered.map((inv: any) => ({
      id: inv.id,
      jobId: inv.jobId,
      note: inv.note,
      createdAt: inv.createdAt,
      notRelevant: notRelevantJobIds.has(inv.jobId),
      favorited: favoritedJobIds.has(inv.jobId),
      match: matchByJob.get(inv.jobId) ?? 0,
      job: inv.job,
    }));

    return NextResponse.json({ invites: rows });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
