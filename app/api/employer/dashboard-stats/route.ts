import { JobStatus, UserRole } from "@prisma/client";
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

// A candidate with at least this match % to one of the employer's live
// jobs counts toward the "high match" metric (PRD: ≥60%).
const HIGH_MATCH_THRESHOLD = 60;

/**
 * Employer "My Jobs" dashboard counters:
 *   - activeCandidates:      candidates seen on the platform within the
 *                            last calendar month (lastActiveAt).
 *   - highMatchCandidates:   distinct candidates with ≥60% match to any
 *                            of this employer's LIVE jobs. Zero until a
 *                            job is published.
 *   - applicationsReceived:  total applications across the employer's
 *                            jobs.
 */
export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/dashboard-stats");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  try {
    const employerId = auth.user.employer.id;

    // "Active within the last calendar month."
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 1);

    // Only LIVE jobs feed the high-match metric — "after a job is
    // published". No live jobs ⇒ zero.
    const liveJobs = await prisma.jobPosting.findMany({
      where: { employerId, status: JobStatus.LIVE },
      select: { id: true },
    });
    const liveJobIds = liveJobs.map((j) => j.id);

    const [activeCandidates, highMatchRows, applicationsReceived] = await Promise.all([
      prisma.user.count({
        where: { role: UserRole.CANDIDATE, lastActiveAt: { gte: cutoff } },
      }),
      liveJobIds.length > 0
        ? prisma.candidateJobMatch.findMany({
            where: { jobId: { in: liveJobIds }, scorePercent: { gte: HIGH_MATCH_THRESHOLD } },
            distinct: ["candidateId"],
            select: { candidateId: true },
          })
        : Promise.resolve([] as { candidateId: string }[]),
      prisma.application.count({ where: { employerId } }),
    ]);

    return NextResponse.json({
      activeCandidates,
      highMatchCandidates: highMatchRows.length,
      applicationsReceived,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
