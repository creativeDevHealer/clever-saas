/**
 * Admin employers list (admin panel PRD §2.1/§2.2). Rows are keyed by
 * User id (an employer user may not have finished creating their
 * EmployerProfile yet — those surface as ONBOARDING).
 *
 * Query params: q, status (ACTIVE|INACTIVE|SUSPENDED|ONBOARDING),
 * hasActiveJobs (yes|no), createdFrom, createdTo, page, pageSize.
 */

import { JobStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { createAdminAccount } from "@/lib/admin-account-creation";
import { logAdminAction } from "@/lib/admin-audit";
import { deriveAccountStatus } from "@/lib/admin";
import { buildEmployerWhere } from "@/lib/admin-list-queries";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { adminCreateEmployerSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/employers");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.user.findMany({
      where: buildEmployerWhere(searchParams),
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        lastActiveAt: true,
        employer: {
          select: {
            id: true,
            companyName: true,
            contactName: true,
            onboardingCompleted: true,
            _count: { select: { postings: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    });

    const page = buildPageResult(rows, pagination);

    // Second pass for per-employer LIVE counts — Prisma can't select two
    // differently-filtered counts of the same relation in one query.
    const employerIds = page.items
      .map((u) => u.employer?.id)
      .filter((id): id is string => Boolean(id));
    const liveCounts = employerIds.length
      ? await prisma.jobPosting.groupBy({
          by: ["employerId"],
          where: { employerId: { in: employerIds }, status: JobStatus.LIVE },
          _count: { _all: true },
        })
      : [];
    const liveByEmployer = new Map(liveCounts.map((r) => [r.employerId, r._count._all]));

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      employers: page.items.map((u) => ({
        id: u.id,
        // The EmployerProfile id, which is what job records point at — the
        // admin "create job" picker needs it, `id` above is the User id.
        employerProfileId: u.employer?.id ?? null,
        companyName: u.employer?.companyName ?? null,
        contactName: u.employer?.contactName ?? u.fullName,
        email: u.email,
        phone: u.phone,
        createdAt: u.createdAt,
        lastActiveAt: u.lastActiveAt,
        jobsCount: u.employer?._count.postings ?? 0,
        activeJobsCount: u.employer ? (liveByEmployer.get(u.employer.id) ?? 0) : 0,
        status: deriveAccountStatus(u.status, u.employer?.onboardingCompleted ?? false),
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

/**
 * Create an employer account from the admin panel. Equivalent to public
 * registration + role selection, including the 2 gifted 2-week ads, so the
 * account can post a job straight away. The admin sets the password and is
 * shown it once so it can be handed over.
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/employers");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const body = await parseBody(request, adminCreateEmployerSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const result = await createAdminAccount({
      role: "EMPLOYER",
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone ?? null,
      companyName: data.companyName,
      markOnboarded: data.markOnboarded ?? true,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.code });
    }

    void logAdminAction({
      adminId: auth.user.id,
      action: "EMPLOYER_CREATED",
      targetType: "EMPLOYER",
      targetId: result.userId,
      targetLabel: data.companyName,
      metadata: {
        email: data.email,
        companyName: data.companyName,
        markOnboarded: data.markOnboarded ?? true,
      },
    });

    return NextResponse.json(
      { id: result.userId, fullName: result.fullName, companyName: data.companyName },
      { status: 201 },
    );
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
