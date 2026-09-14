/**
 * Admin dashboard counters (admin panel PRD §5): totals for employers,
 * candidates, jobs by status, completed profiles and completed
 * assessments. Read-only aggregates — cheap enough to compute on demand.
 */

import { CandidateAssessmentStatus, JobStatus, UserRole, UserStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/metrics");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  try {
    // Sequential on purpose: five cheap counts, and a Promise.all burst
    // needs five pool connections at once — observed to trip connection
    // timeouts on a degraded Supabase pooler link while sequential
    // queries sail through.
    // Deleted accounts are anonymised shells and no longer count as users.
    const totalEmployers = await prisma.user.count({
      where: { role: UserRole.EMPLOYER, status: { not: UserStatus.DELETED } },
    });
    const totalCandidates = await prisma.user.count({
      where: { role: UserRole.CANDIDATE, status: { not: UserStatus.DELETED } },
    });
    const jobsByStatus = await prisma.jobPosting.groupBy({
      by: ["status"],
      _count: { _all: true },
    });
    // Scoped to users whose role is still CANDIDATE — orphaned profiles
    // exist (e.g. role changed later) and would otherwise make these
    // counters exceed the candidate total.
    const completedProfiles = await prisma.candidateProfile.count({
      where: { onboardingCompleted: true, user: { role: UserRole.CANDIDATE } },
    });
    // "Completed the assessment" = took it at least once, pass or fail.
    const completedAssessments = await prisma.candidateProfile.count({
      where: {
        assessmentStatus: { not: CandidateAssessmentStatus.NOT_STARTED },
        user: { role: UserRole.CANDIDATE },
      },
    });

    const jobCounts: Record<JobStatus, number> = {
      DRAFT: 0,
      PENDING_PAYMENT: 0,
      LIVE: 0,
      CLOSED: 0,
      EXPIRED: 0,
    };
    for (const row of jobsByStatus) {
      jobCounts[row.status] = row._count._all;
    }

    return NextResponse.json({
      totalEmployers,
      totalCandidates,
      jobs: jobCounts,
      totalJobs: Object.values(jobCounts).reduce((sum, n) => sum + n, 0),
      candidatesWithCompletedProfiles: completedProfiles,
      candidatesWithCompletedAssessment: completedAssessments,
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
