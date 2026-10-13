import { NextResponse } from "next/server";

import { isVisibleAccountStatus } from "@/lib/account-visibility";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  CANDIDATE_COMPLETENESS_SELECT,
  isCandidateProfileComplete,
} from "@/lib/candidate-job-preview";
import { recordCandidateApplied } from "@/lib/apply-reminders";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { applyJobSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function POST(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/jobs/[id]/apply");
  const auth = await requireSession(["CANDIDATE"]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  const { id } = await params;
  const parsed = await parseBody(request, applyJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    // Candidates can only apply once the mandatory profile criteria are
    // complete (same rule as the dashboard banner / preview mode). The UI
    // hides the apply action, but enforce it here too.
    const candidateProfile = await prisma.candidateProfile.findUnique({
      where: { id: auth.user.candidate.id },
      select: CANDIDATE_COMPLETENESS_SELECT,
    });
    if (!isCandidateProfileComplete(candidateProfile)) {
      return NextResponse.json(
        {
          error: "Complete your sales agent profile before applying to jobs.",
          code: "PROFILE_INCOMPLETE",
        },
        { status: 403 },
      );
    }

    const job = await prisma.jobPosting.findUnique({
      where: { id },
      include: {
        employer: {
          select: {
            id: true,
            userId: true,
            companyName: true,
            user: { select: { status: true } },
          },
        },
      },
    });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    // A blocked or deleted employer's job is hidden, so it can't be applied to.
    if (job.status !== "LIVE" || !isVisibleAccountStatus(job.employer.user.status)) {
      return NextResponse.json({ error: "Job is not live" }, { status: 400 });
    }

    const [rejected, existing] = await Promise.all([
      prisma.employerCandidateJobRejection.findUnique({
        where: {
          employerId_candidateId_jobId: {
            employerId: job.employerId,
            candidateId: auth.user.candidate.id,
            jobId: job.id,
          },
        },
        select: { id: true },
      }),
      prisma.application.findFirst({
        where: {
          candidateId: auth.user.candidate.id,
          jobId: job.id,
        },
        select: { id: true },
      }),
    ]);

    if (rejected) {
      return NextResponse.json(
        { error: "You cannot apply to this job.", code: "JOB_ACCESS_REVOKED" },
        { status: 403 },
      );
    }
    if (existing) {
      return NextResponse.json({ error: "Already applied to this job" }, { status: 409 });
    }

    const application = await prisma.application.create({
      data: {
        candidateId: auth.user.candidate.id,
        candidateUserId: auth.user.id,
        employerId: job.employer.id,
        jobId: job.id,
        note: parsed.data.note ?? null,
        stage: "NEW",
      },
    });

    // Durable "applied once" marker — survives a later withdraw (which
    // hard-deletes the Application) so apply-reminders never nag someone
    // who already applied. Best-effort: never fail the apply over it.
    await recordCandidateApplied(prisma, auth.user.candidate.id, job.id);

    // Was there an outstanding invitation from this employer for this
    // job? If yes, fire the more specific "candidate applied from your
    // invite" notification so the employer can opt in/out of that
    // specifically. Otherwise fall through to the generic APPLICATION
    // path.
    const invite = await (prisma as any).invitation.findUnique({
      where: {
        employerId_candidateId_jobId: {
          employerId: job.employer.id,
          candidateId: auth.user.candidate.id,
          jobId: job.id,
        },
      },
      select: { id: true },
    });

    const match = await prisma.candidateJobMatch.findUnique({
      where: {
        candidateId_jobId: { candidateId: auth.user.candidate.id, jobId: job.id },
      },
      select: { scorePercent: true },
    });

    if (invite) {
      await notify(job.employer.userId, {
        type: "APPLICATION_FROM_INVITE",
        title: "המועמד שהזמנת הגיש מועמדות",
        body: `${auth.user.fullName} הגיש/ה מועמדות למשרה "${job.title}" בעקבות ההזמנה ששלחת.`,
        jobId: job.id,
        data: {
          candidateName: auth.user.fullName,
          jobTitle: job.title,
        },
      });
    } else {
      await notify(job.employer.userId, {
        type: "APPLICATION",
        title: "מועמדות חדשה",
        body: `${auth.user.fullName} הגיש/ה מועמדות למשרה "${job.title}"`,
        jobId: job.id,
        data: {
          candidateName: auth.user.fullName,
          jobTitle: job.title,
          matchPercent: match?.scorePercent ?? null,
        },
      });
    }

    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
