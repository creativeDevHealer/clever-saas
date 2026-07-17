/**
 * Admin candidates list (admin panel PRD §3.1/§3.2). Rows keyed by User
 * id. Negative filters are expressed as NOT(positive) so users without a
 * CandidateProfile row yet still match "no video" / "incomplete" etc.
 *
 * Query params: q, status (ACTIVE|INACTIVE|SUSPENDED|ONBOARDING),
 * profileComplete (yes|no), assessment (yes|no), video (yes|no),
 * optIn (yes|no), createdFrom, createdTo, page, pageSize.
 */

import {
  CandidateAssessmentStatus,
  Prisma,
  UserRole,
  UserStatus,
} from "@prisma/client";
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
import { computeCandidateProfileScore } from "@/lib/profile-score";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/candidates");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || undefined;
  const status = searchParams.get("status") || undefined;
  const profileComplete = parseBoolParam(searchParams.get("profileComplete"));
  const assessment = parseBoolParam(searchParams.get("assessment"));
  const video = parseBoolParam(searchParams.get("video"));
  const optIn = parseBoolParam(searchParams.get("optIn"));
  const createdFrom = parseDateParam(searchParams.get("createdFrom"));
  const createdTo = parseDateParam(searchParams.get("createdTo"));
  const sort = searchParams.get("sort") === "asc" ? "asc" : "desc";

  try {
    const andConditions: Prisma.UserWhereInput[] = [];

    if (q) {
      andConditions.push({
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { firstName: { contains: q, mode: "insensitive" } },
          { lastName: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    if (status === "SUSPENDED" || status === "INACTIVE") {
      andConditions.push({ status: status as UserStatus });
    } else if (status === "ACTIVE") {
      andConditions.push({
        status: UserStatus.ACTIVE,
        candidate: { onboardingCompleted: true },
      });
    } else if (status === "ONBOARDING") {
      andConditions.push({
        status: UserStatus.ACTIVE,
        NOT: { candidate: { onboardingCompleted: true } },
      });
    }

    const positive = {
      profileComplete: { candidate: { onboardingCompleted: true } },
      assessment: {
        candidate: { assessmentStatus: { not: CandidateAssessmentStatus.NOT_STARTED } },
      },
      video: { candidate: { introVideoUrl: { not: null } } },
      optIn: { candidate: { databaseOptIn: true } },
    } satisfies Record<string, Prisma.UserWhereInput>;

    for (const [key, filter] of [
      ["profileComplete", profileComplete],
      ["assessment", assessment],
      ["video", video],
      ["optIn", optIn],
    ] as const) {
      if (filter === true) andConditions.push(positive[key]);
      else if (filter === false) andConditions.push({ NOT: positive[key] });
    }

    if (createdFrom || createdTo) {
      andConditions.push({ createdAt: { gte: createdFrom, lte: createdTo } });
    }

    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.user.findMany({
      where: {
        role: UserRole.CANDIDATE,
        AND: andConditions.length > 0 ? andConditions : undefined,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        fullName: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        lastActiveAt: true,
        candidate: {
          select: {
            onboardingCompleted: true,
            profilePictureUrl: true,
            jobRegion: true,
            agentType: true,
            employmentScope: true,
            employmentType: true,
            leadTypes: true,
            languages: true,
            baseSalaryExpectation: true,
            totalSalaryExpectation: true,
            introVideoUrl: true,
            assessmentStatus: true,
            assessmentCompletedAt: true,
            assessmentRetakeAvailableAt: true,
            databaseOptIn: true,
            _count: { select: { employmentHistory: true } },
          },
        },
      },
      orderBy: { createdAt: sort },
      skip: pagination.skip,
      take: pagination.take,
    });

    const page = buildPageResult(rows, pagination);

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      candidates: page.items.map((u) => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        createdAt: u.createdAt,
        lastActiveAt: u.lastActiveAt,
        profileComplete: u.candidate?.onboardingCompleted ?? false,
        profileScore: u.candidate
          ? computeCandidateProfileScore({
              ...u.candidate,
              historyCount: u.candidate._count.employmentHistory,
            })
          : 0,
        assessmentStatus: u.candidate?.assessmentStatus ?? "NOT_STARTED",
        assessmentCompletedAt: u.candidate?.assessmentCompletedAt ?? null,
        assessmentRetakeAvailableAt: u.candidate?.assessmentRetakeAvailableAt ?? null,
        videoUploaded: Boolean(u.candidate?.introVideoUrl),
        databaseOptIn: u.candidate?.databaseOptIn ?? true,
        status: deriveAccountStatus(u.status, u.candidate?.onboardingCompleted ?? false),
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
