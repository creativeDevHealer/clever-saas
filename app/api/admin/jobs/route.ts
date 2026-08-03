/**
 * Admin jobs list (admin panel PRD §4.1/§4.2).
 *
 * Query params: q (title), company, status (JobStatus), region,
 * duration (weeks), createdFrom, createdTo, publishedFrom, publishedTo,
 * page, pageSize.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { buildJobWhere } from "@/lib/admin-list-queries";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/jobs");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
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
