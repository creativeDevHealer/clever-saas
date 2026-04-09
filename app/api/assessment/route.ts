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
  averageProfessionalSalesModelScores,
  getStaticProfessionalSalesQuestionsPayload,
  getStaticProfessionalSalesQuestionsPayloadByLocale,
  PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
  scoreStaticProfessionalSalesAssessment,
} from "@/lib/static-professional-sales-assessment";
import { prisma } from "@/lib/prisma";
import { assessmentSubmissionSchema } from "@/lib/validators";

export const runtime = "nodejs";
type AssessmentStatus = "NOT_STARTED" | "PASSED" | "FAILED";

function assessmentScoresPayload(row: {
  confidenceScore: number;
  objectionHandlingScore: number;
  proactivityScore: number;
  resilienceScore: number;
  communicationScore: number;
  processDisciplineScore: number;
  learningAgilityScore: number;
  empathyScore: number;
  assertivenessScore: number;
}) {
  return {
    confidenceScore: row.confidenceScore,
    objectionHandlingScore: row.objectionHandlingScore,
    proactivityScore: row.proactivityScore,
    resilienceScore: row.resilienceScore,
    communicationScore: row.communicationScore,
    processDisciplineScore: row.processDisciplineScore,
    learningAgilityScore: row.learningAgilityScore,
    empathyScore: row.empathyScore,
    assertivenessScore: row.assertivenessScore,
  };
}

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
    const locale = new URL(request.url).searchParams.get("locale") ?? undefined;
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
      },
    });
    const candidateWithAssessment = auth.user.candidate as typeof auth.user.candidate & {
      assessmentStatus?: AssessmentStatus | null;
      assessmentFailedAt?: Date | null;
      assessmentRetakeAvailableAt?: Date | null;
    };
    const existingAssessmentWithStatus = existingAssessment;

    const status =
      existingAssessmentWithStatus?.status ?? candidateWithAssessment.assessmentStatus ?? "NOT_STARTED";
    const scoresRow = existingAssessmentWithStatus
      ? assessmentScoresPayload(existingAssessmentWithStatus)
      : null;
    const scoresForResult =
      status === "PASSED" || status === "FAILED" ? scoresRow : null;
    const averageScore =
      scoresForResult != null ? averageProfessionalSalesModelScores(scoresForResult) : null;

    return NextResponse.json({
      completed: status === "PASSED",
      status,
      failedAt: existingAssessmentWithStatus?.failedAt ?? candidateWithAssessment.assessmentFailedAt ?? null,
      retakeAvailableAt:
        existingAssessmentWithStatus?.retakeAvailableAt ??
        candidateWithAssessment.assessmentRetakeAvailableAt ??
        null,
      questions: locale
        ? getStaticProfessionalSalesQuestionsPayloadByLocale(locale)
        : getStaticProfessionalSalesQuestionsPayload(),
      scores: scoresForResult,
      averageScore,
      passingAveragePercent: PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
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
      select: { id: true, status: true, retakeAvailableAt: true },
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
    const averageScore = averageProfessionalSalesModelScores(scoring.modelScores);
    const passed = averageScore >= PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT;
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
        },
        update: {
          ...scoring.modelScores,
          rawAnswersJson: scoring.rawAnswersJson,
          status,
          failedAt: passed ? null : now,
          retakeAvailableAt: nextRetakeAt,
        },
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
        },
      });

      return assessment;
    });
    const createdWithStatus = created as typeof created & {
      status?: AssessmentStatus;
      failedAt?: Date | null;
      retakeAvailableAt?: Date | null;
    };

    const postScores = assessmentScoresPayload(createdWithStatus);
    const postAverage = averageProfessionalSalesModelScores(postScores);

    return NextResponse.json(
      {
        completed: createdWithStatus.status === "PASSED",
        status: createdWithStatus.status ?? "NOT_STARTED",
        failedAt: createdWithStatus.failedAt ?? null,
        retakeAvailableAt: createdWithStatus.retakeAvailableAt ?? null,
        scores: postScores,
        averageScore: postAverage,
        passingAveragePercent: PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
      },
      { status: 201 },
    );
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

