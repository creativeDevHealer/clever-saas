import { JobStatus, NotificationType, UserRole } from "@prisma/client";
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

    // Subscription check commented out - purchase feature skipped
    // const subscription = await prisma.employerSubscription.findUnique({
    //   where: { employerId: auth.user.employer.id },
    // });
    // if (!subscription || !subscription.active || subscription.tokensRemaining <= 0) {
    //   await prisma.jobPosting.update({
    //     where: { id: job.id },
    //     data: { status: JobStatus.PENDING_PAYMENT },
    //   });
    //   return NextResponse.json(
    //     { error: "Active posting package required before publish" },
    //     { status: 402 },
    //   );
    // }

    const durationWeeks = parsed.data.durationWeeks ?? 2; // Default to 2 weeks if not provided
    const publishedAt = new Date();
    const expiresAt = new Date(
      publishedAt.getTime() + durationWeeks * 7 * 24 * 60 * 60 * 1000,
    );

    const updatedJob = await prisma.jobPosting.update({
      where: { id: job.id },
      data: {
        status: JobStatus.LIVE,
        publishedAt,
        expiresAt,
      },
    });

    // Subscription update commented out - purchase feature skipped
    // const [updatedJob] = await prisma.$transaction([
    //   prisma.jobPosting.update({
    //     where: { id: job.id },
    //     data: {
    //       status: JobStatus.LIVE,
    //       publishedAt,
    //       expiresAt,
    //     },
    //   }),
    //   prisma.employerSubscription.update({
    //     where: { employerId: auth.user.employer.id },
    //     data: {
    //       tokensRemaining: {
    //         decrement: 1,
    //       },
    //       durationWeeks,
    //     },
    //   }),
    // ]);

    await recalculateJobMatches(prisma, updatedJob.id);

    const threshold = getMatchThreshold();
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

    if (candidateMatches.length > 0) {
      await prisma.notification.createMany({
        data: candidateMatches.map((match) => ({
          userId: match.candidate.userId,
          type: NotificationType.MATCH_UPDATE,
          title: "A matching job was published",
          body: `A new job is now live: "${updatedJob.title}".`,
        })),
      });
    }

    await prisma.notification.create({
      data: {
        userId: auth.user.id,
        type: NotificationType.APPLICATION,
        title: "Job published successfully",
        body: `Your job "${updatedJob.title}" is now live.`,
      },
    });

    return NextResponse.json({ job: updatedJob });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
