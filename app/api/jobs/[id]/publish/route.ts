import { JobStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { validateMandatoryCriteria } from "@/lib/job-posting";
import { recalculateJobMatches } from "@/lib/match-service";
import { getMatchThreshold } from "@/lib/matching";
import { getMatchNotificationThreshold } from "@/lib/platform-settings";
import { notify } from "@/lib/notifications";
import { decrementPostBucket } from "@/lib/post-credit-buckets";
import { prisma } from "@/lib/prisma";
import { publishJobSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/jobs/[id]/publish");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id } = await params;
  const parsed = await parseBody(request, publishJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const job = await prisma.jobPosting.findUnique({
      where: { id },
      include: {
        employer: { select: { companyName: true, companyAnonymous: true } },
      },
    });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (job.employerId !== auth.user.employer.id) {
      return forbiddenResponse("Not allowed to publish this job");
    }
    const criteriaState = validateMandatoryCriteria(job);
    if (!criteriaState.complete) {
      return NextResponse.json(
        {
          error: "All 10 mandatory criteria are required before publish",
          missingMandatoryCriteria: criteriaState.missing,
        },
        { status: 400 },
      );
    }

    // The job's own adDuration is authoritative — ignore any duration
    // the client sends so a stale UI can't decrement the wrong bucket.
    // If the job was saved without a duration, fall back to the client
    // hint, then 2 weeks.
    const durationWeeks = job.adDuration ?? parsed.data.durationWeeks ?? 2;
    if (durationWeeks !== 2 && durationWeeks !== 4) {
      return NextResponse.json(
        { error: "Unsupported ad duration — must be 2 or 4 weeks." },
        { status: 400 },
      );
    }

    const publishedAt = new Date();
    const expiresAt = new Date(
      publishedAt.getTime() + durationWeeks * 7 * 24 * 60 * 60 * 1000,
    );

    // Decrement a post-credit bucket (monthly first, then one-time) and
    // flip the job LIVE in the same transaction — if no credits are
    // available the transaction throws and the job stays as-is.
    const employerId = auth.user.employer.id;
    const txOutcome = await prisma.$transaction(async (tx: any) => {
      const bucket = await decrementPostBucket(tx, employerId, durationWeeks);
      if (!bucket) return { ok: false as const };
      const updated = await tx.jobPosting.update({
        where: { id: job.id },
        data: {
          status: JobStatus.LIVE,
          publishedAt,
          expiresAt,
          adDuration: durationWeeks,
        },
      });
      return { ok: true as const, job: updated, bucket };
    });

    if (!txOutcome.ok) {
      // Keep the job as a draft so the employer can retry publishing
      // after buying credits. Also surface the duration back to the
      // client in the payload so it can open an informative modal.
      await prisma.jobPosting.update({
        where: { id: job.id },
        data: { status: JobStatus.DRAFT },
      });
      return NextResponse.json(
        {
          error:
            durationWeeks === 2
              ? "No 2-week post credits available. Purchase posts or activate a monthly subscription."
              : "No 4-week post credits available. Purchase posts or activate a monthly subscription.",
          reason: "insufficient_credits",
          durationWeeks,
          jobId: job.id,
        },
        { status: 402 },
      );
    }

    const updatedJob = txOutcome.job;

    await recalculateJobMatches(prisma, updatedJob.id);

    // Who gets told about a new match is the admin-configurable
    // notification threshold (PRD §10.2), which is a different question
    // from the matching engine's own cutoff for what counts as a match at
    // all. The higher of the two wins, so this can never notify people
    // about scores the engine wouldn't call a match.
    const threshold = Math.max(getMatchThreshold(), await getMatchNotificationThreshold());
    const candidateMatches = await prisma.candidateJobMatch.findMany({
      where: {
        jobId: updatedJob.id,
        scorePercent: { gte: threshold },
      },
      include: {
        candidate: {
          select: { userId: true },
        },
      },
      take: 200,
    });

    const anonymous =
      updatedJob.adVisibility === "Anonymous" || job.employer.companyAnonymous;
    const companyLabel = anonymous ? "" : job.employer.companyName ?? "";

    // Per PRD §1.1 each match ≥50% fires a MATCH_UPDATE. Channels
    // (email/WhatsApp/digest) are resolved per-candidate inside notify().
    // We don't await per-row to keep the response snappy — the in-app
    // row is what the candidate UI listens for; email is bonus.
    await Promise.allSettled(
      candidateMatches.map((match) =>
        notify(match.candidate.userId, {
          type: "MATCH_UPDATE_CANDIDATE",
          title: "יש לך התאמה חדשה",
          body: `משרה חדשה פורסמה: "${updatedJob.title}"`,
          jobId: updatedJob.id,
          data: {
            jobTitle: updatedJob.title,
            companyLabel,
            matchPercent: match.scorePercent,
          },
        }),
      ),
    );

    return NextResponse.json({ job: updatedJob });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
