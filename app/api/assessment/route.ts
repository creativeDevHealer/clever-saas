import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  getStaticProfessionalSalesQuestionsPayload,
  scoreStaticProfessionalSalesAssessment,
} from "@/lib/static-professional-sales-assessment";
import { prisma } from "@/lib/prisma";
import { assessmentSubmissionSchema } from "@/lib/validators";

export const runtime = "nodejs";
const PASSING_AVERAGE_PERCENT = 70;
type AssessmentStatus = "NOT_STARTED" | "PASSED" | "FAILED";

const addMonths = (date: Date, months: number) => {
  const result = new Date(date);
  const dayOfMonth = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const maxDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(dayOfMonth, maxDay));
  return result;
};

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/assessment");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing." }, { status: 404 });
  }

  try {
    const existingAssessment = await prisma.candidateAssessment.findUnique({
      where: { candidateId: auth.user.candidate.id },
      select: {
        confidenceScore: true,
        objectionHandlingScore: true,
        proactivityScore: true,
        resilienceScore: true,
        communicationScore: true,
        processDisciplineScore: true,
        learningAgilityScore: true,
        empathyScore: true,
        assertivenessScore: true,
        status: true,
        failedAt: true,
        retakeAvailableAt: true,
      } as any,
    });
    const candidateWithAssessment = auth.user.candidate as typeof auth.user.candidate & {
      assessmentStatus?: AssessmentStatus | null;
      assessmentFailedAt?: Date | null;
      assessmentRetakeAvailableAt?: Date | null;
    };
    const existingAssessmentWithStatus = existingAssessment as
      | (typeof existingAssessment & {
        status?: AssessmentStatus;
        failedAt?: Date | null;
        retakeAvailableAt?: Date | null;
      })
      | null;

    return NextResponse.json({
      completed: existingAssessmentWithStatus?.status === "PASSED",
      status: existingAssessmentWithStatus?.status ?? candidateWithAssessment.assessmentStatus ?? "NOT_STARTED",
      failedAt: existingAssessmentWithStatus?.failedAt ?? candidateWithAssessment.assessmentFailedAt ?? null,
      retakeAvailableAt:
        existingAssessmentWithStatus?.retakeAvailableAt ??
        candidateWithAssessment.assessmentRetakeAvailableAt ??
        null,
      questions: getStaticProfessionalSalesQuestionsPayload(),
      scores:
        existingAssessmentWithStatus?.status === "PASSED"
          ? {
            confidenceScore: existingAssessmentWithStatus.confidenceScore,
            objectionHandlingScore: existingAssessmentWithStatus.objectionHandlingScore,
            proactivityScore: existingAssessmentWithStatus.proactivityScore,
            resilienceScore: existingAssessmentWithStatus.resilienceScore,
            communicationScore: existingAssessmentWithStatus.communicationScore,
            processDisciplineScore: existingAssessmentWithStatus.processDisciplineScore,
            learningAgilityScore: existingAssessmentWithStatus.learningAgilityScore,
            empathyScore: existingAssessmentWithStatus.empathyScore,
            assertivenessScore: existingAssessmentWithStatus.assertivenessScore,
          }
          : null,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/assessment");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing." }, { status: 404 });
  }

  const parsed = await parseBody(request, assessmentSubmissionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const existing = await prisma.candidateAssessment.findUnique({
      where: { candidateId: auth.user.candidate.id },
      select: { id: true, status: true, retakeAvailableAt: true } as any,
    });
    const existingWithStatus = existing as
      | (typeof existing & {
        status?: AssessmentStatus;
        retakeAvailableAt?: Date | null;
      })
      | null;

    if (existingWithStatus?.status === "PASSED") {
      return NextResponse.json(
        { error: "Assessment is already completed and cannot be retaken." },
        { status: 409 },
      );
    }
    if (
      existingWithStatus?.status === "FAILED" &&
      existingWithStatus.retakeAvailableAt &&
      existingWithStatus.retakeAvailableAt > new Date()
    ) {
      return NextResponse.json(
        {
          error: "Assessment retake is locked for 3 months after a failed attempt.",
          retakeAvailableAt: existingWithStatus.retakeAvailableAt,
        },
        { status: 409 },
      );
    }

    const scoring = scoreStaticProfessionalSalesAssessment(parsed.data.answers);
    const now = new Date();
    const scoreValues = Object.values(scoring.modelScores);
    const averageScore =
      scoreValues.length > 0
        ? scoreValues.reduce((sum, value) => sum + value, 0) / scoreValues.length
        : 0;
    const passed = averageScore >= PASSING_AVERAGE_PERCENT;
    const nextRetakeAt = passed ? null : addMonths(now, 3);
    const status = passed ? "PASSED" : "FAILED";

    const created = await prisma.$transaction(async (tx) => {
      const assessment = await tx.candidateAssessment.upsert({
        where: { candidateId: auth.user.candidate!.id },
        create: {
          candidateId: auth.user.candidate!.id,
          ...scoring.modelScores,
          rawAnswersJson: scoring.rawAnswersJson,
          status,
          failedAt: passed ? null : now,
          retakeAvailableAt: nextRetakeAt,
        } as any,
        update: {
          ...scoring.modelScores,
          rawAnswersJson: scoring.rawAnswersJson,
          status,
          failedAt: passed ? null : now,
          retakeAvailableAt: nextRetakeAt,
        } as any,
      });

      await tx.candidateProfile.update({
        where: { id: auth.user.candidate!.id },
        data: {
          assessmentCompletedAt: passed ? now : null,
          assessmentStatus: status,
          assessmentFailedAt: passed ? null : now,
          assessmentRetakeAvailableAt: nextRetakeAt,
          onboardingStep: {
            set: 3,
          },
        } as any,
      });

      return assessment;
    });
    const createdWithStatus = created as typeof created & {
      status?: AssessmentStatus;
      failedAt?: Date | null;
      retakeAvailableAt?: Date | null;
    };

    return NextResponse.json(
      {
        completed: createdWithStatus.status === "PASSED",
        status: createdWithStatus.status ?? "NOT_STARTED",
        failedAt: createdWithStatus.failedAt ?? null,
        retakeAvailableAt: createdWithStatus.retakeAvailableAt ?? null,
        scores:
          createdWithStatus.status === "PASSED"
            ? {
              confidenceScore: createdWithStatus.confidenceScore,
              objectionHandlingScore: createdWithStatus.objectionHandlingScore,
              proactivityScore: createdWithStatus.proactivityScore,
              resilienceScore: createdWithStatus.resilienceScore,
              communicationScore: createdWithStatus.communicationScore,
              processDisciplineScore: createdWithStatus.processDisciplineScore,
              learningAgilityScore: createdWithStatus.learningAgilityScore,
              empathyScore: createdWithStatus.empathyScore,
              assertivenessScore: createdWithStatus.assertivenessScore,
            }
            : null,
      },
      { status: 201 },
    );
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

