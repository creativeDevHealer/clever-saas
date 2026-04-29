import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/candidate/applications");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const params = parsePagination(searchParams, { defaultPageSize: 20, maxPageSize: 100 });

    const rows = await prisma.application.findMany({
      where: {
        candidateId: auth.user.candidate.id,
      },
      include: {
        job: {
          include: {
            employer: {
              include: {
                user: {
                  select: {
                    fullName: true,
                  },
                },
              },
            },
            matches: {
              where: {
                candidateId: auth.user.candidate.id,
              },
              take: 1,
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      skip: params.skip,
      take: params.take,
    });
    const page = buildPageResult(rows, params);

    // Look up which (job, employer) pairs in this page also have an
    // Invitation for the current candidate — used by the UI to show an
    // "Invited" badge on applications that started as invitations.
    const pageJobIds = page.items.map((application) => application.jobId);
    const invitedRows = pageJobIds.length
      ? await (prisma as any).invitation.findMany({
          where: {
            candidateId: auth.user.candidate.id,
            jobId: { in: pageJobIds },
          },
          select: { jobId: true },
        })
      : [];
    const invitedJobIds = new Set(
      (invitedRows as Array<{ jobId: string }>).map((r) => r.jobId),
    );

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      applications: page.items.map((application) => {
        const hidden =
          application.job.adVisibility === "Anonymous" ||
          application.job.employer.companyAnonymous === true;
        return {
          id: application.id,
          note: application.note,
          stage: application.stage,
          bookmarked: application.bookmarked,
          updatedAt: application.updatedAt,
          createdAt: application.createdAt,
          fitPercent: application.job.matches[0]?.scorePercent ?? 0,
          invited: invitedJobIds.has(application.jobId),
          job: {
            id: application.job.id,
            title: application.job.title,
            description: application.job.description,
            baseSalary: application.job.baseSalary,
            averageTotalCompensation: application.job.averageTotalCompensation,
            languagesRequired: application.job.languagesRequired,
            status: application.job.status,
            publishedAt: application.job.publishedAt,
          },
          employer: {
            id: application.job.employer.id,
            name: hidden
              ? ""
              : application.job.employer.companyName ??
              application.job.employer.user.fullName,
            logoUrl: hidden ? null : application.job.employer.logoUrl ?? null,
            employerAnonymous: hidden,
          },
        };
      }),
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
