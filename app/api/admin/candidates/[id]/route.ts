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

import { CandidateAssessmentStatus, UserRole, UserStatus } from "@prisma/client";
import { NextResponse, after } from "next/server";
import { z } from "zod";

import { diffRecords, logAdminAction } from "@/lib/admin-audit";
import { deriveAccountStatus } from "@/lib/admin";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  invalidateSessionCache,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { recalculateCandidateMatchesAndNotify } from "@/lib/match-service";
import { prisma } from "@/lib/prisma";
import { computeCandidateProfileScore } from "@/lib/profile-score";
import { adminCandidateProfileSchema } from "@/lib/validators";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/candidates/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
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
            educationInstitution: true,
            educationProgram: true,
            educationStartYear: true,
            educationEndYear: true,
            certificationIssuer: true,
            certificationName: true,
            certificationStartYear: true,
            certificationEndYear: true,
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
 * Profile fields an admin may write on an existing candidate.
 *
 * These are the onboarding answers the candidate would normally supply
 * themselves — support needs them so a profile can be completed on behalf of
 * someone who is stuck or hit a technical problem. Kept as an explicit list
 * (rather than spreading the whole request body onto the profile) so a new
 * column is never writable from the panel by accident.
 */
const PROFILE_FIELD_KEYS = [
  "residenceCity",
  "databaseOptIn",
  "jobRegion",
  "agentType",
  "availability",
  "employmentScope",
  "employmentType",
  "leadTypes",
  "languages",
  "candidateBenefitsPerks",
  "baseSalaryExpectation",
  "totalSalaryExpectation",
  "about",
  "achievements",
  "educationInstitution",
  "educationProgram",
  "educationStartYear",
  "educationEndYear",
  "certificationIssuer",
  "certificationName",
  "certificationStartYear",
  "certificationEndYear",
  "onboardingCompleted",
] as const;

type ProfileFieldKey = (typeof PROFILE_FIELD_KEYS)[number];

/**
 * The subset of profile fields the matching engine reads. Writing any of them
 * invalidates this candidate's match table, so it has to be recomputed.
 */
const MATCHING_FIELD_KEYS = new Set<ProfileFieldKey>([
  "jobRegion",
  "agentType",
  "availability",
  "employmentScope",
  "employmentType",
  "leadTypes",
  "languages",
  "baseSalaryExpectation",
  "totalSalaryExpectation",
]);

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
    databaseOptIn: z.boolean().optional(),
    resetAssessment: z.literal(true).optional(),
    /** Internal reason / notes — required for the sensitive actions below. */
    reason: z.string().trim().max(1000).optional(),
  })
  .extend(adminCandidateProfileSchema.shape)
  .extend({ residenceCity: z.string().trim().max(200).nullable().optional() })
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
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  // Everything destined for CandidateProfile, narrowed to the keys the client
  // actually sent, so an omitted field is left alone rather than nulled.
  const profileData: Record<string, unknown> = {};
  for (const key of PROFILE_FIELD_KEYS) {
    const value = (data as Record<string, unknown>)[key];
    if (value !== undefined) profileData[key] = value;
  }
  const profileKeys = Object.keys(profileData) as ProfileFieldKey[];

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
            assessmentStatus: true,
            residenceCity: true,
            databaseOptIn: true,
            jobRegion: true,
            agentType: true,
            availability: true,
            employmentScope: true,
            employmentType: true,
            leadTypes: true,
            languages: true,
            candidateBenefitsPerks: true,
            baseSalaryExpectation: true,
            totalSalaryExpectation: true,
            about: true,
            achievements: true,
            educationInstitution: true,
            educationProgram: true,
            educationStartYear: true,
            educationEndYear: true,
            certificationIssuer: true,
            certificationName: true,
            certificationStartYear: true,
            certificationEndYear: true,
            onboardingCompleted: true,
          },
        },
      },
    });
    if (!user || user.role !== UserRole.CANDIDATE) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }
    if (user.status === UserStatus.DELETED) {
      return NextResponse.json({ error: "This account has been deleted." }, { status: 400 });
    }

    // Snapshot the pre-change values for the audit trail's before/after.
    const previousDatabaseOptIn = user.candidate?.databaseOptIn ?? null;
    const previousAssessmentStatus = user.candidate?.assessmentStatus ?? null;
    const candidateRecord = (user.candidate ?? {}) as Record<string, unknown>;
    const previousProfile: Record<string, unknown> = {};
    for (const key of profileKeys) previousProfile[key] = candidateRecord[key] ?? null;

    if ((profileKeys.length > 0 || data.resetAssessment) && !user.candidate) {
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
        },
      });

      if (profileKeys.length > 0 && user.candidate) {
        await tx.candidateProfile.update({
          where: { id: user.candidate.id },
          data: profileData,
        });
      }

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

    // Editing matching criteria leaves the candidate match table stale, so it
    // has to be recomputed — the same thing the candidate's own profile save
    // does. Deferred via after(): a full recalculation is slow and the
    // response does not depend on it.
    const candidateId = user.candidate?.id;
    if (candidateId && profileKeys.some((key) => MATCHING_FIELD_KEYS.has(key))) {
      after(async () => {
        try {
          await recalculateCandidateMatchesAndNotify(prisma, candidateId);
        } catch (error) {
          logApiError(context, error, { phase: "admin-candidate-match-recalc" });
        }
      });
    }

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
        ...previousProfile,
      },
      {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...profileData,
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
