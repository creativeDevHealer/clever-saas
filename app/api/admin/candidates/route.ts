/**
 * Admin candidates list (admin panel PRD §3.1/§3.2). Rows keyed by User
 * id. Negative filters are expressed as NOT(positive) so users without a
 * CandidateProfile row yet still match "no video" / "incomplete" etc.
 *
 * Query params: q, status (ACTIVE|INACTIVE|SUSPENDED|ONBOARDING),
 * profileComplete (yes|no), assessment (yes|no), video (yes|no),
 * optIn (yes|no), createdFrom, createdTo, page, pageSize.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { createAdminAccount } from "@/lib/admin-account-creation";
import { logAdminAction } from "@/lib/admin-audit";
import { deriveAccountStatus } from "@/lib/admin";
import { buildCandidateWhere } from "@/lib/admin-list-queries";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { computeCandidateProfileScore } from "@/lib/profile-score";
import { adminCreateCandidateSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/candidates");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);
  const sort = searchParams.get("sort") === "asc" ? "asc" : "desc";

  try {
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.user.findMany({
      where: buildCandidateWhere(searchParams),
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

/**
 * Create a candidate account from the admin panel — the same end state as
 * public registration + role selection, without walking the flow. The admin
 * sets the password and is shown it once so it can be handed to the person.
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/candidates");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const body = await parseBody(request, adminCreateCandidateSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const result = await createAdminAccount({
      role: "CANDIDATE",
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone ?? null,
      markOnboarded: data.markOnboarded ?? true,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.code });
    }

    void logAdminAction({
      adminId: auth.user.id,
      action: "CANDIDATE_CREATED",
      targetType: "CANDIDATE",
      targetId: result.userId,
      targetLabel: result.fullName,
      metadata: { email: data.email, markOnboarded: data.markOnboarded ?? true },
    });

    return NextResponse.json({ id: result.userId, fullName: result.fullName }, { status: 201 });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
