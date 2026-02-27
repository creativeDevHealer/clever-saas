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
        anonymous: true,
        title: true,
        description: true,
        agentType: true,
        availability: true,
        leadTypes: true,
        baseSalary: true,
        totalSalary: true,
        employmentExtent: true,
        geographicFocus: true,
        languages: true,
        experienceBracket: true,
        customerTypes: true,
        region: true,
        city: true,
        positionScope: true,
        employmentType: true,
        interactionType: true,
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
      agentType: hasOwn("agentType")
        ? normalizeNullableString(parsed.data.agentType)
        : existing.agentType,
      leadTypes: hasOwn("leadTypes")
        ? normalizeNullableString(parsed.data.leadTypes)
        : existing.leadTypes,
      employmentExtent: hasOwn("employmentExtent")
        ? normalizeNullableString(parsed.data.employmentExtent)
        : existing.employmentExtent,
      geographicFocus: hasOwn("geographicFocus")
        ? normalizeNullableString(parsed.data.geographicFocus)
        : existing.geographicFocus,
      languages: hasOwn("languages")
        ? normalizeNullableString(parsed.data.languages)
        : existing.languages,
      experienceBracket: hasOwn("experienceBracket")
        ? normalizeNullableString(parsed.data.experienceBracket)
        : existing.experienceBracket,
      customerTypes: hasOwn("customerTypes")
        ? normalizeNullableString(parsed.data.customerTypes)
        : existing.customerTypes,
      baseSalary: hasOwn("baseSalary")
        ? parsed.data.baseSalary ?? null
        : existing.baseSalary,
      totalSalary: hasOwn("totalSalary")
        ? parsed.data.totalSalary ?? null
        : existing.totalSalary,
      region: hasOwn("region")
        ? normalizeNullableString(parsed.data.region)
        : existing.region,
      city: hasOwn("city") ? normalizeNullableString(parsed.data.city) : existing.city,
      positionScope: hasOwn("positionScope")
        ? normalizeNullableString(parsed.data.positionScope)
        : existing.positionScope,
      employmentType: hasOwn("employmentType")
        ? normalizeNullableString(parsed.data.employmentType)
        : existing.employmentType,
      interactionType: hasOwn("interactionType")
        ? normalizeNullableString(parsed.data.interactionType)
        : existing.interactionType,
      availability: hasOwn("availability")
        ? normalizeNullableString(parsed.data.availability)
        : existing.availability,
    };
    const nextAnonymous = hasOwn("anonymous")
      ? parsed.data.anonymous ?? false
      : existing.anonymous;

    if (
      nextCriteria.baseSalary != null &&
      nextCriteria.totalSalary != null &&
      nextCriteria.totalSalary < nextCriteria.baseSalary
    ) {
      return jsonError(context, 400, "Total salary must be greater than or equal to base salary.");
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
        ...(hasOwn("anonymous") ? { anonymous: parsed.data.anonymous ?? false } : {}),
        ...nextCriteria,
        mandatoryCriteriaCount,
        status: requestedStatus ?? inferredStatus,
      },
    });

    await recalculateJobMatches(prisma, updated.id);

    if (existing.status !== updated.status || existing.title !== updated.title || existing.anonymous !== nextAnonymous) {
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
        (existing.title !== updated.title || existing.anonymous !== nextAnonymous)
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
