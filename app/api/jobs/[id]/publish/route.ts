import { JobStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { recalculateJobMatches } from "@/lib/match-service";
import { prisma } from "@/lib/prisma";
import { publishJobSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function POST(request: Request, { params }: Params) {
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
    if (job.mandatoryCriteriaCount < 10) {
      return NextResponse.json(
        { error: "All 10 mandatory criteria are required before publish" },
        { status: 400 },
      );
    }

    const subscription = await prisma.employerSubscription.findUnique({
      where: { employerId: auth.user.employer.id },
    });
    if (!subscription || !subscription.active || subscription.tokensRemaining <= 0) {
      await prisma.jobPosting.update({
        where: { id: job.id },
        data: { status: JobStatus.PENDING_PAYMENT },
      });
      return NextResponse.json(
        { error: "Active posting package required before publish" },
        { status: 402 },
      );
    }

    const durationWeeks = parsed.data.durationWeeks ?? subscription.durationWeeks;
    const publishedAt = new Date();
    const expiresAt = new Date(
      publishedAt.getTime() + durationWeeks * 7 * 24 * 60 * 60 * 1000,
    );

    const [updatedJob] = await prisma.$transaction([
      prisma.jobPosting.update({
        where: { id: job.id },
        data: {
          status: JobStatus.LIVE,
          publishedAt,
          expiresAt,
        },
      }),
      prisma.employerSubscription.update({
        where: { employerId: auth.user.employer.id },
        data: {
          tokensRemaining: {
            decrement: 1,
          },
          durationWeeks,
        },
      }),
    ]);

    await recalculateJobMatches(prisma, updatedJob.id);

    return NextResponse.json({ job: updatedJob });
  } catch (error) {
    console.error("POST /api/jobs/[id]/publish failed", error);
    return serverErrorResponse();
  }
}
