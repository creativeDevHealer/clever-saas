/**
 * Admin employers list (admin panel PRD §2.1/§2.2). Rows are keyed by
 * User id (an employer user may not have finished creating their
 * EmployerProfile yet — those surface as ONBOARDING).
 *
 * Query params: q, status (ACTIVE|INACTIVE|SUSPENDED|ONBOARDING),
 * hasActiveJobs (yes|no), createdFrom, createdTo, page, pageSize.
 */

import { JobStatus, Prisma, UserRole, UserStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { deriveAccountStatus, parseBoolParam, parseDateParam } from "@/lib/admin";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/employers");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || undefined;
  const status = searchParams.get("status") || undefined;
  const hasActiveJobs = parseBoolParam(searchParams.get("hasActiveJobs"));
  const createdFrom = parseDateParam(searchParams.get("createdFrom"));
  const createdTo = parseDateParam(searchParams.get("createdTo"));

  try {
    const andConditions: Prisma.UserWhereInput[] = [];

    if (q) {
      andConditions.push({
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { employer: { companyName: { contains: q, mode: "insensitive" } } },
          { employer: { contactName: { contains: q, mode: "insensitive" } } },
        ],
      });
    }

    if (status === "SUSPENDED" || status === "INACTIVE") {
      andConditions.push({ status: status as UserStatus });
    } else if (status === "ACTIVE") {
      andConditions.push({
        status: UserStatus.ACTIVE,
        employer: { onboardingCompleted: true },
      });
    } else if (status === "ONBOARDING") {
      andConditions.push({
        status: UserStatus.ACTIVE,
        NOT: { employer: { onboardingCompleted: true } },
      });
    }

    if (hasActiveJobs === true) {
      andConditions.push({ employer: { postings: { some: { status: JobStatus.LIVE } } } });
    } else if (hasActiveJobs === false) {
      andConditions.push({ NOT: { employer: { postings: { some: { status: JobStatus.LIVE } } } } });
    }

    if (createdFrom || createdTo) {
      andConditions.push({ createdAt: { gte: createdFrom, lte: createdTo } });
    }

    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.user.findMany({
      where: {
        role: UserRole.EMPLOYER,
        AND: andConditions.length > 0 ? andConditions : undefined,
      },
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
