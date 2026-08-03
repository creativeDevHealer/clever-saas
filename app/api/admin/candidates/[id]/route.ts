/**
 * Admin candidate detail + basic actions (admin panel PRD §3.3/§3.4).
 * Keyed by User id.
 *
 * GET   → personal/contact details, matching criteria, experience, files,
 *         video/assessment status, applications and invites.
 * PATCH → edit basic details, set account status, toggle database
 *         opt-in, reset the sales assessment. After a reset the candidate
 *         can retake immediately; the normal one-attempt-per-3-months
 *         rule re-applies automatically on their next submission (the
 *         assessment route sets retakeAvailableAt on every attempt).
 * Every mutation is written to AdminAuditLog.
 */

import { CandidateAssessmentStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { diffRecords, logAdminAction } from "@/lib/admin-audit";
import { deriveAccountStatus } from "@/lib/admin";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  invalidateSessionCache,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeCandidateProfileScore } from "@/lib/profile-score";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/candidates/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  const { id } = await params;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        phone: true,
        fullName: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        statusReason: true,
        createdAt: true,
        lastActiveAt: true,
        candidate: {
          select: {
            id: true,
            onboardingCompleted: true,
            profilePictureUrl: true,
            residenceCity: true,
            about: true,
            achievements: true,
            jobRegion: true,
            agentType: true,
            availability: true,
            employmentScope: true,
            employmentType: true,
            leadTypes: true,
            languages: true,
            baseSalaryExpectation: true,
            totalSalaryExpectation: true,
            resumeUrl: true,
            coverLetterUrl: true,
            introVideoUrl: true,
            salesCallRecordingUrl: true,
            otherFileUrl: true,
            assessmentStatus: true,
            assessmentCompletedAt: true,
            assessmentRetakeAvailableAt: true,
            databaseOptIn: true,
            whatsappConsent: true,
            employmentHistory: {
              select: {
                id: true,
                companyName: true,
                roleTitle: true,
                startMonth: true,
                startYear: true,
                endMonth: true,
                endYear: true,
                isCurrent: true,
              },
              orderBy: [{ startYear: "desc" }, { startMonth: "desc" }],
            },
            applications: {
              select: {
                id: true,
                stage: true,
                createdAt: true,
                job: {
                  select: {
                    id: true,
                    title: true,
                    status: true,
                    employer: { select: { companyName: true } },
                  },
                },
              },
              orderBy: { createdAt: "desc" },
            },
            invitations: {
              select: {
                id: true,
                createdAt: true,
                job: {
                  select: {
                    id: true,
                    title: true,
                    employer: { select: { companyName: true } },
                  },
                },
              },
              orderBy: { createdAt: "desc" },
            },
            _count: { select: { employmentHistory: true } },
          },
        },
      },
    });

    if (!user || user.role !== UserRole.CANDIDATE) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }

    return NextResponse.json({
      candidate: {
        ...user,
        accountStatus: deriveAccountStatus(
          user.status,
          user.candidate?.onboardingCompleted ?? false,
        ),
        profileScore: user.candidate
          ? computeCandidateProfileScore({
              ...user.candidate,
              firstName: user.firstName,
              lastName: user.lastName,
              phone: user.phone,
              historyCount: user.candidate._count.employmentHistory,
            })
          : 0,
      },
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

/**
 * Account status is deliberately absent here — suspend/ban/restore goes
 * through POST /api/admin/users/[id]/moderation so the mandatory-reason
 * rule (PRD §8.2) lives in exactly one place.
 */
const patchSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100).optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    residenceCity: z.string().trim().max(200).nullable().optional(),
    databaseOptIn: z.boolean().optional(),
    resetAssessment: z.literal(true).optional(),
    /** Internal reason / notes — required for the sensitive actions below. */
    reason: z.string().trim().max(1000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "No changes provided" })
  .refine(
    // PRD §11.1 lists assessment resets and candidate-database include/
    // exclude as auditable actions, and §14 requires internal notes on
    // every sensitive action — so those two cannot be done silently.
    (data) =>
      !(data.resetAssessment || data.databaseOptIn !== undefined) ||
      (data.reason?.trim().length ?? 0) > 0,
    { message: "A reason is required to reset an assessment or change database inclusion." },
  );

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/candidates/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        status: true,
        fullName: true,
        firstName: true,
        lastName: true,
        phone: true,
        authUserId: true,
        candidate: {
          select: {
            id: true,
            databaseOptIn: true,
            residenceCity: true,
            assessmentStatus: true,
          },
        },
      },
    });
    if (!user || user.role !== UserRole.CANDIDATE) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }

    // Snapshot the pre-change values for the audit trail's before/after.
    const previousDatabaseOptIn = user.candidate?.databaseOptIn ?? null;
    const previousResidenceCity = user.candidate?.residenceCity ?? null;
    const previousAssessmentStatus = user.candidate?.assessmentStatus ?? null;

    const needsProfile =
      data.residenceCity !== undefined ||
      data.databaseOptIn !== undefined ||
      data.resetAssessment;
    if (needsProfile && !user.candidate) {
      return NextResponse.json(
        { error: "Candidate profile not created yet; profile fields cannot be edited." },
        { status: 400 },
      );
    }

    const nextFirst = data.firstName ?? user.firstName;
    const nextLast = data.lastName ?? user.lastName;
    const nameChanged = data.firstName !== undefined || data.lastName !== undefined;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
          ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
          ...(nameChanged
            ? { fullName: [nextFirst, nextLast].filter(Boolean).join(" ") || user.fullName }
            : {}),
          ...(data.phone !== undefined ? { phone: data.phone } : {}),
          ...(data.residenceCity !== undefined || data.databaseOptIn !== undefined
            ? {
                candidate: {
                  update: {
                    ...(data.residenceCity !== undefined
                      ? { residenceCity: data.residenceCity }
                      : {}),
                    ...(data.databaseOptIn !== undefined
                      ? { databaseOptIn: data.databaseOptIn }
                      : {}),
                  },
                },
              }
            : {}),
        },
      });

      if (data.resetAssessment && user.candidate) {
        await tx.candidateAssessment.deleteMany({ where: { candidateId: user.candidate.id } });
        await tx.candidateProfile.update({
          where: { id: user.candidate.id },
          data: {
            assessmentStatus: CandidateAssessmentStatus.NOT_STARTED,
            assessmentCompletedAt: null,
            assessmentFailedAt: null,
            assessmentRetakeAvailableAt: null,
          },
        });
      }
    });

    if (user.authUserId) invalidateSessionCache(user.authUserId);

    const reason = data.reason?.trim() || null;

    if (data.resetAssessment) {
      void logAdminAction({
        adminId: auth.user.id,
        action: "CANDIDATE_ASSESSMENT_RESET",
        targetType: "CANDIDATE",
        targetId: user.id,
        targetLabel: user.fullName,
        reason,
        beforeValue: { assessmentStatus: previousAssessmentStatus },
        afterValue: { assessmentStatus: CandidateAssessmentStatus.NOT_STARTED },
      });
    }

    // PRD §11.1 tracks candidate-database inclusion as its own action
    // rather than folding it into a generic edit.
    if (data.databaseOptIn !== undefined && data.databaseOptIn !== previousDatabaseOptIn) {
      void logAdminAction({
        adminId: auth.user.id,
        action: data.databaseOptIn ? "CANDIDATE_DB_INCLUDED" : "CANDIDATE_DB_EXCLUDED",
        targetType: "CANDIDATE",
        targetId: user.id,
        targetLabel: user.fullName,
        reason,
        beforeValue: { databaseOptIn: previousDatabaseOptIn },
        afterValue: { databaseOptIn: data.databaseOptIn },
      });
    }

    const changes = diffRecords(
      {
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        residenceCity: previousResidenceCity,
      },
      {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.residenceCity !== undefined ? { residenceCity: data.residenceCity } : {}),
      },
    );
    if (changes) {
      void logAdminAction({
        adminId: auth.user.id,
        action: "CANDIDATE_EDIT",
        targetType: "CANDIDATE",
        targetId: user.id,
        targetLabel: user.fullName,
        reason,
        beforeValue: changes.before,
        afterValue: changes.after,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
