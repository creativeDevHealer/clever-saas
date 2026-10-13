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
 *   - highMatchCandidates:   distinct candidates with ≥60% match to any
 *                            of this employer's LIVE jobs. Zero until a
 *                            job is published.
 *   - applicationsReceived:  total applications across the employer's
 *                            jobs.
 *
 * Deliberately does NOT expose the platform-wide count of active
 * candidates — employers must not see the size of the candidate pool
 * (that metric lives only in the admin dashboard).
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

    // Only LIVE jobs feed the high-match metric — "after a job is
    // published". No live jobs ⇒ zero. Filtering the matches through the
    // job relation keeps this a single parallel round trip instead of
    // loading the live job ids first.
    const [highMatchRows, applicationsReceived] = await Promise.all([
      prisma.candidateJobMatch.findMany({
        where: {
          job: { employerId, status: JobStatus.LIVE },
          scorePercent: { gte: HIGH_MATCH_THRESHOLD },
        },
        distinct: ["candidateId"],
        select: { candidateId: true },
      }),
      prisma.application.count({ where: { employerId } }),
    ]);

    return NextResponse.json({
      highMatchCandidates: highMatchRows.length,
      applicationsReceived,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
