/**
 * Admin jobs list (admin panel PRD §4.1/§4.2).
 *
 * Query params: q (title), company, status (JobStatus), region,
 * duration (weeks), createdFrom, createdTo, publishedFrom, publishedTo,
 * page, pageSize.
 */

import { JobStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { logAdminAction } from "@/lib/admin-audit";
import { buildJobWhere } from "@/lib/admin-list-queries";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { countMandatoryCriteria, normalizeNullableString } from "@/lib/job-posting";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { adminCreateJobSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/jobs");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.jobPosting.findMany({
      where: buildJobWhere(searchParams),
      select: {
        id: true,
        title: true,
        status: true,
        adDuration: true,
        jobRegion: true,
        createdAt: true,
        publishedAt: true,
        expiresAt: true,
        employer: {
          select: { companyName: true, user: { select: { id: true } } },
        },
        _count: { select: { applications: true, invitations: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    });

    const page = buildPageResult(rows, pagination);

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      jobs: page.items.map((j) => ({
        id: j.id,
        title: j.title,
        companyName: j.employer.companyName,
        employerUserId: j.employer.user.id,
        status: j.status,
        adDuration: j.adDuration,
        region: j.jobRegion,
        createdAt: j.createdAt,
        publishedAt: j.publishedAt,
        expiresAt: j.expiresAt,
        applicationsCount: j._count.applications,
        invitesCount: j._count.invitations,
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

/**
 * Create a job on an employer's behalf from the admin panel.
 *
 * The job is always created as a DRAFT, whatever status the form asks for:
 * going live is a separate, deliberate step on the job detail page, which
 * stamps the dates and runs the match + notification fan-out. Creating a job
 * here does not consume the employer's post credits — an admin-created job is
 * a support/back-office action, not a purchase.
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/jobs");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const body = await parseBody(request, adminCreateJobSchema);
  if (!body.ok) return body.response;
  const { employerId, ...jobFields } = body.data;

  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { id: employerId },
      select: { id: true, companyName: true, postingDurationWeeks: true },
    });
    if (!employer) {
      return NextResponse.json({ error: "Employer not found" }, { status: 404 });
    }

    if (
      jobFields.baseSalary != null &&
      jobFields.averageTotalCompensation != null &&
      jobFields.averageTotalCompensation < jobFields.baseSalary
    ) {
      return NextResponse.json(
        { error: "Average total compensation must be greater than or equal to base salary." },
        { status: 400 },
      );
    }

    const created = await prisma.jobPosting.create({
      data: {
        ...jobFields,
        title: jobFields.title.trim(),
        description: normalizeNullableString(jobFields.description),
        employerId: employer.id,
        adVisibility: jobFields.adVisibility ?? "Public",
        adDuration: jobFields.adDuration ?? employer.postingDurationWeeks ?? 2,
        status: JobStatus.DRAFT,
        mandatoryCriteriaCount: countMandatoryCriteria(jobFields),
      },
      select: { id: true, title: true },
    });

    void logAdminAction({
      adminId: auth.user.id,
      action: "JOB_CREATED",
      targetType: "JOB",
      targetId: created.id,
      targetLabel: created.title,
      relatedType: "EMPLOYER",
      relatedId: employer.id,
      metadata: { companyName: employer.companyName },
    });

    return NextResponse.json({ id: created.id, title: created.title }, { status: 201 });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
