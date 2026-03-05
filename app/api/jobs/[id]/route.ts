import { JobStatus, NotificationType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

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
import {
  countMandatoryCriteria,
  normalizeNullableString,
  validateMandatoryCriteria,
} from "@/lib/job-posting";
import { recalculateJobMatches } from "@/lib/match-service";
import { getMatchThreshold } from "@/lib/matching";
import { prisma } from "@/lib/prisma";
import { updateJobSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: Params) {
  const context = createApiRequestContext(_request, "/api/jobs/[id]");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  const { id } = await params;

  try {
    const job = await prisma.jobPosting.findUnique({
      where: { id },
      include: {
        applications: true,
        matches: true,
        employer: {
          include: {
            user: {
              select: { fullName: true },
            },
          },
        },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (
      auth.user.role === UserRole.EMPLOYER &&
      auth.user.employer &&
      job.employerId !== auth.user.employer.id
    ) {
      return forbiddenResponse("Not allowed to access this job");
    }

    return NextResponse.json({
      job: {
        ...job,
        missingMandatoryCriteria: validateMandatoryCriteria(job).missing,
      },
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/jobs/[id]");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id } = await params;
  const parsed = await parseBody(request, updateJobSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const existing = await prisma.jobPosting.findUnique({
      where: { id },
      select: {
        id: true,
        employerId: true,
        status: true,
        adVisibility: true,
        title: true,
        description: true,
        salesInteractionFormat: true,
        leadOrigin: true,
        baseSalary: true,
        averageTotalCompensation: true,
        employmentScope: true,
        jobRegion: true,
        languagesRequired: true,
        requiredExperience: true,
        customerTypes: true,
        workLocation: true,
        employmentType: true,
        optionalFieldsJson: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existing.employerId !== auth.user.employer.id) {
      return forbiddenResponse("Not allowed to edit this job");
    }

    const hasOwn = (key: keyof typeof parsed.data) =>
      Object.prototype.hasOwnProperty.call(parsed.data, key);

    const nextCriteria = {
      requiredExperience: hasOwn("requiredExperience")
        ? normalizeNullableString(parsed.data.requiredExperience)
        : existing.requiredExperience,
      jobRegion: hasOwn("jobRegion")
        ? normalizeNullableString(parsed.data.jobRegion)
        : existing.jobRegion,
      salesInteractionFormat: hasOwn("salesInteractionFormat")
        ? normalizeNullableString(parsed.data.salesInteractionFormat)
        : existing.salesInteractionFormat,
      employmentScope: hasOwn("employmentScope")
        ? normalizeNullableString(parsed.data.employmentScope)
        : existing.employmentScope,
      languagesRequired: hasOwn("languagesRequired")
        ? normalizeNullableString(parsed.data.languagesRequired)
        : existing.languagesRequired,
      employmentType: hasOwn("employmentType")
        ? normalizeNullableString(parsed.data.employmentType)
        : existing.employmentType,
      customerTypes: hasOwn("customerTypes")
        ? normalizeNullableString(parsed.data.customerTypes)
        : existing.customerTypes,
      leadOrigin: hasOwn("leadOrigin")
        ? normalizeNullableString(parsed.data.leadOrigin)
        : existing.leadOrigin,
      baseSalary: hasOwn("baseSalary")
        ? parsed.data.baseSalary ?? null
        : existing.baseSalary,
      averageTotalCompensation: hasOwn("averageTotalCompensation")
        ? parsed.data.averageTotalCompensation ?? null
        : existing.averageTotalCompensation,
      workLocation: hasOwn("workLocation")
        ? normalizeNullableString(parsed.data.workLocation)
        : existing.workLocation,
    };
    const nextAdVisibility = hasOwn("adVisibility")
      ? parsed.data.adVisibility ?? "Public"
      : existing.adVisibility;

    if (
      nextCriteria.baseSalary != null &&
      nextCriteria.averageTotalCompensation != null &&
      nextCriteria.averageTotalCompensation < nextCriteria.baseSalary
    ) {
      return jsonError(context, 400, "Average total compensation must be greater than or equal to base salary.");
    }

    const mandatoryCriteriaCount = countMandatoryCriteria(nextCriteria);
    const inferredStatus =
      existing.status === JobStatus.DRAFT || existing.status === JobStatus.PENDING_PAYMENT
        ? mandatoryCriteriaCount >= 10
          ? JobStatus.PENDING_PAYMENT
          : JobStatus.DRAFT
        : existing.status;

    const requestedStatus = parsed.data.status as JobStatus | undefined;
    if (requestedStatus === JobStatus.PENDING_PAYMENT && mandatoryCriteriaCount < 10) {
      return jsonError(
        context,
        400,
        "Cannot move to pending payment before all 10 mandatory criteria are complete.",
        { missingMandatoryCriteria: validateMandatoryCriteria(nextCriteria).missing },
      );
    }

    const updated = await prisma.jobPosting.update({
      where: { id },
      data: {
        ...(hasOwn("title")
          ? { title: parsed.data.title ? parsed.data.title.trim() : existing.title }
          : {}),
        ...(hasOwn("description")
          ? { description: normalizeNullableString(parsed.data.description) }
          : {}),
        ...(hasOwn("optionalFieldsJson")
          ? { optionalFieldsJson: normalizeNullableString(parsed.data.optionalFieldsJson) }
          : {}),
        ...(hasOwn("adVisibility") ? { adVisibility: parsed.data.adVisibility ?? "Public" } : {}),
        ...nextCriteria,
        mandatoryCriteriaCount,
        status: requestedStatus ?? inferredStatus,
      },
    });

    await recalculateJobMatches(prisma, updated.id);

    if (existing.status !== updated.status || existing.title !== updated.title || existing.adVisibility !== nextAdVisibility) {
      const notifications: Array<{
        userId: string;
        type: NotificationType;
        title: string;
        body: string;
      }> = [];

      if (updated.status === JobStatus.LIVE && existing.status !== JobStatus.LIVE) {
        const threshold = getMatchThreshold();
        const candidateMatches = await prisma.candidateJobMatch.findMany({
          where: {
            jobId: updated.id,
            scorePercent: { gte: threshold },
          },
          include: {
            candidate: {
              select: { userId: true },
            },
          },
          take: 200,
        });

        for (const match of candidateMatches) {
          notifications.push({
            userId: match.candidate.userId,
            type: NotificationType.MATCH_UPDATE,
            title: "New matching job is now live",
            body: `A role matching your profile is now live: "${updated.title}".`,
          });
        }
      }

      if (updated.status === JobStatus.EXPIRED && existing.status !== JobStatus.EXPIRED) {
        const applicantUsers = await prisma.application.findMany({
          where: { jobId: updated.id },
          select: { candidateUserId: true },
          distinct: ["candidateUserId"],
        });

        for (const applicant of applicantUsers) {
          notifications.push({
            userId: applicant.candidateUserId,
            type: NotificationType.EXPIRY,
            title: "Job posting expired",
            body: `The job "${updated.title}" is no longer accepting applications.`,
          });
        }
      }

      if (
        existing.status === JobStatus.LIVE &&
        updated.status === JobStatus.LIVE &&
        (existing.title !== updated.title || existing.adVisibility !== nextAdVisibility)
      ) {
        const applicantUsers = await prisma.application.findMany({
          where: { jobId: updated.id },
          select: { candidateUserId: true },
          distinct: ["candidateUserId"],
        });

        for (const applicant of applicantUsers) {
          notifications.push({
            userId: applicant.candidateUserId,
            type: NotificationType.MATCH_UPDATE,
            title: "Job posting was updated",
            body: `A posting you applied for was updated: "${updated.title}".`,
          });
        }
      }

      if (notifications.length > 0) {
        await prisma.notification.createMany({
          data: notifications,
        });
      }
    }

    return NextResponse.json({
      job: updated,
      missingMandatoryCriteria: validateMandatoryCriteria(nextCriteria).missing,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const context = createApiRequestContext(_request, "/api/jobs/[id]");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { id } = await params;

  try {
    const existing = await prisma.jobPosting.findUnique({
      where: { id },
      select: { employerId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existing.employerId !== auth.user.employer.id) {
      return forbiddenResponse("Not allowed to delete this job");
    }

    await prisma.jobPosting.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
