import { UserRole, UserStatus } from "@prisma/client";
import { NextResponse, after } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  invalidateSessionCache,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { computeCustomerTypes, computeExperienceBracket } from "@/lib/experience";
import { recalculateCandidateMatchesAndNotify } from "@/lib/match-service";
import { normalizePhoneForStorage } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import {
  averageProfessionalSalesModelScores,
  PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
  type ProfessionalSalesModelScores,
} from "@/lib/static-professional-sales-assessment";
import { getNationalAverages } from "@/lib/assessment-benchmark";
import { candidateOnboardingSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/onboarding/candidate");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return jsonError(context, 404, "Candidate profile not found");
  }

  try {
    const [user, candidate, entries, assessmentRow] = await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.user.id },
        select: {
          firstName: true,
          lastName: true,
          fullName: true,
          phone: true,
          email: true,
        },
      } as any),
      prisma.candidateProfile.findUnique({
        where: { id: auth.user.candidate.id },
      }),
      prisma.employmentHistory.findMany({
        where: { candidateId: auth.user.candidate.id },
      }),
      prisma.candidateAssessment.findUnique({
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
        },
      }),
    ]);

    if (!candidate) {
      return jsonError(context, 404, "Candidate profile not found");
    }

    const parseNameFromFullName = (fullName: string) => {
      const parts = fullName.trim().split(/\s+/);
      if (parts.length === 0) return { firstName: "", lastName: "" };
      if (parts.length === 1) return { firstName: parts[0], lastName: "" };
      return {
        firstName: parts[0],
        lastName: parts.slice(1).join(" "),
      };
    };

    const userFirstName = (user as any)?.firstName;
    const userLastName = (user as any)?.lastName;
    const userFullName = (user as any)?.fullName ?? "";

    const { firstName: parsedFirstName, lastName: parsedLastName } =
      userFirstName || userLastName
        ? { firstName: userFirstName ?? "", lastName: userLastName ?? "" }
        : parseNameFromFullName(userFullName);

    const history = entries.map((e) => ({
      startMonth: e.startMonth,
      startYear: e.startYear,
      endMonth: e.endMonth,
      endYear: e.endYear,
      isCurrent: e.isCurrent,
      customerTypes: e.customerTypes,
    }));
    const experienceBracket = computeExperienceBracket(history);
    const customerTypes = computeCustomerTypes(history);

    const assessmentScores: ProfessionalSalesModelScores | null =
      assessmentRow && (assessmentRow.status === "PASSED" || assessmentRow.status === "FAILED")
        ? {
          confidenceScore: assessmentRow.confidenceScore,
          objectionHandlingScore: assessmentRow.objectionHandlingScore,
          proactivityScore: assessmentRow.proactivityScore,
          resilienceScore: assessmentRow.resilienceScore,
          communicationScore: assessmentRow.communicationScore,
          processDisciplineScore: assessmentRow.processDisciplineScore,
          learningAgilityScore: assessmentRow.learningAgilityScore,
          empathyScore: assessmentRow.empathyScore,
          assertivenessScore: assessmentRow.assertivenessScore,
        }
        : null;
    const assessmentAverageScore =
      assessmentScores != null ? averageProfessionalSalesModelScores(assessmentScores) : null;
    const nationalAverages =
      assessmentScores != null ? await getNationalAverages() : null;

    return NextResponse.json({
      candidate: {
        ...candidate,
        candidateBenefitsPerks: candidate.candidateBenefitsPerks ?? null,
        experienceBracket,
        customerTypes,
        assessmentScores,
        assessmentAverageScore,
        assessmentNationalAverages: nationalAverages,
        passingAveragePercent: PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
      },
      user: {
        firstName: parsedFirstName || null,
        lastName: parsedLastName || null,
        phone: user?.phone ?? null,
        email: user?.email ?? null,
      },
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function PATCH(request: Request) {
  const context = createApiRequestContext(request, "/api/onboarding/candidate");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return jsonError(context, 404, "Candidate profile not found");
  }

  const parsed = await parseBody(request, candidateOnboardingSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const {
      firstName,
      lastName,
      phone,
      email,
      experienceBracket,
      customerTypes,
      currentEmployerAnonymous,
      ...candidateData
    } = parsed.data as typeof parsed.data & { experienceBracket?: string; customerTypes?: string };

    const hasCurrentEmployment = await prisma.employmentHistory.findFirst({
      where: { candidateId: auth.user.candidate.id, isCurrent: true },
      select: { id: true },
    });
    const effectiveAnonymous =
      currentEmployerAnonymous === true && hasCurrentEmployment ? true : false;

    // Same rule as registration (PRD §8.2): a banned account's phone can't
    // be reused — otherwise a Google signup could simply add it here.
    const normalizedPhone = phone ? normalizePhoneForStorage(phone) : null;
    if (normalizedPhone) {
      const banned = await prisma.user.findFirst({
        where: { phone: normalizedPhone, status: UserStatus.BANNED, NOT: { id: auth.user.id } },
        select: { id: true },
      });
      if (banned) {
        return jsonError(context, 403, "This phone number can't be used. Please contact support.");
      }
    }

    const updatePromises: Array<Promise<unknown>> = [];

    if (firstName !== undefined || lastName !== undefined || phone !== undefined || email !== undefined) {
      const userUpdate: {
        firstName?: string | null;
        lastName?: string | null;
        phone?: string | null;
        email?: string;
      } = {};
      if (firstName !== undefined) userUpdate.firstName = firstName || null;
      if (lastName !== undefined) userUpdate.lastName = lastName || null;
      // Normalize phone to E.164 on save so downstream consumers (WhatsApp
      // deep links, SMS/WhatsApp outbound providers) always see the same
      // shape regardless of how the user typed it.
      if (phone !== undefined) userUpdate.phone = normalizePhoneForStorage(phone);
      if (email !== undefined && email !== null) userUpdate.email = email;

      updatePromises.push(
        prisma.user.update({
          where: { id: auth.user.id },
          data: userUpdate,
        }),
      );
    }

    updatePromises.push(
      prisma.candidateProfile.update({
        where: { id: auth.user.candidate.id },
        data: {
          ...candidateData,
          ...(currentEmployerAnonymous !== undefined
            ? { currentEmployerAnonymous: effectiveAnonymous }
            : {}),
        },
      }),
    );

    const [, updated] = await Promise.all(updatePromises);

    if (auth.user.authUserId) invalidateSessionCache(auth.user.authUserId);

    // Match recalculation scans every live job + rewrites this candidate's
    // entire match table inside a transaction — slow on data-heavy
    // accounts. The candidate doesn't need fresh matches synchronously
    // to advance to the next onboarding step, so defer it via `after()`
    // and let the response return immediately.
    const candidateId = auth.user.candidate.id;
    after(async () => {
      try {
        await recalculateCandidateMatchesAndNotify(prisma, candidateId);
      } catch (error) {
        logApiError(context, error, { phase: "post-response-match-recalc" });
      }
    });

    return NextResponse.json({ candidate: updated });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
