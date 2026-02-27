import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { getAssessmentDefinition, scoreCandidateAssessment } from "@/lib/assessment";
import { prisma } from "@/lib/prisma";
import { assessmentSubmissionSchema } from "@/lib/validators";

export const runtime = "nodejs";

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
    const [definition, existingAssessment] = await Promise.all([
      getAssessmentDefinition(),
      prisma.candidateAssessment.findUnique({
        where: { candidateId: auth.user.candidate.id },
      }),
    ]);

    return NextResponse.json({
      completed: Boolean(existingAssessment),
      questions: definition.questions.map((question) => ({
        questionId: question.questionId,
        text: question.text,
        options: question.options.map((option) => ({
          optionId: option.optionId,
          text: option.text,
        })),
      })),
      scores: existingAssessment
        ? {
            confidenceScore: existingAssessment.confidenceScore,
            objectionHandlingScore: existingAssessment.objectionHandlingScore,
            proactivityScore: existingAssessment.proactivityScore,
            resilienceScore: existingAssessment.resilienceScore,
            communicationScore: existingAssessment.communicationScore,
            processDisciplineScore: existingAssessment.processDisciplineScore,
            learningAgilityScore: existingAssessment.learningAgilityScore,
            empathyScore: existingAssessment.empathyScore,
            assertivenessScore: existingAssessment.assertivenessScore,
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
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Assessment is already completed and cannot be retaken." },
        { status: 409 },
      );
    }

    const scoring = await scoreCandidateAssessment(parsed.data.answers);

    const created = await prisma.$transaction(async (tx) => {
      const assessment = await tx.candidateAssessment.create({
        data: {
          candidateId: auth.user.candidate!.id,
          ...scoring.modelScores,
          rawAnswersJson: scoring.rawAnswersJson,
        },
      });

      await tx.candidateProfile.update({
        where: { id: auth.user.candidate!.id },
        data: {
          assessmentCompletedAt: new Date(),
          onboardingStep: {
            set: 3,
          },
        },
      });

      return assessment;
    });

    return NextResponse.json(
      {
        completed: true,
        scores: {
          confidenceScore: created.confidenceScore,
          objectionHandlingScore: created.objectionHandlingScore,
          proactivityScore: created.proactivityScore,
          resilienceScore: created.resilienceScore,
          communicationScore: created.communicationScore,
          processDisciplineScore: created.processDisciplineScore,
          learningAgilityScore: created.learningAgilityScore,
          empathyScore: created.empathyScore,
          assertivenessScore: created.assertivenessScore,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

