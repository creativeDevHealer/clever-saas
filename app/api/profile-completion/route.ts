import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  computeCandidateProfileScore,
  computeEmployerProfileScore,
} from "@/lib/profile-score";

export const runtime = "nodejs";

export type ProfileCompletionItem = {
  key: string;
  completed: boolean;
};

export type ProfileCompletionPayload = {
  role: "CANDIDATE" | "EMPLOYER";
  items: ProfileCompletionItem[];
  completed: number;
  total: number;
  score: number;
};

function isNonEmptyString(value: string | null | undefined) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasNumber(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value);
}

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/profile-completion");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    if (auth.user.role === UserRole.CANDIDATE) {
      if (!auth.user.candidate) {
        return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
      }

      const candidateId = auth.user.candidate.id;
      const [candidate, userRow, historyCount] = await Promise.all([
        prisma.candidateProfile.findUnique({
          where: { id: candidateId },
          select: {
            profilePictureUrl: true,
            residenceCity: true,
            availability: true,
            jobRegion: true,
            agentType: true,
            employmentScope: true,
            employmentType: true,
            leadTypes: true,
            languages: true,
            baseSalaryExpectation: true,
            totalSalaryExpectation: true,
            about: true,
            achievements: true,
            resumeUrl: true,
            coverLetterUrl: true,
            otherFileUrl: true,
            introVideoUrl: true,
            assessmentStatus: true,
          },
        }),
        prisma.user.findUnique({
          where: { id: auth.user.id },
          select: { firstName: true, lastName: true, phone: true },
        }),
        prisma.employmentHistory.count({ where: { candidateId } }),
      ]);

      if (!candidate) {
        return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
      }

      const mandatoryComplete =
        isNonEmptyString(candidate.jobRegion) &&
        isNonEmptyString(candidate.agentType) &&
        isNonEmptyString(candidate.employmentScope) &&
        isNonEmptyString(candidate.languages) &&
        isNonEmptyString(candidate.employmentType) &&
        isNonEmptyString(candidate.leadTypes) &&
        hasNumber(candidate.baseSalaryExpectation) &&
        hasNumber(candidate.totalSalaryExpectation);

      const experienceComplete = historyCount > 0;
      const assessmentComplete = candidate.assessmentStatus === "PASSED";
      const introVideoComplete = isNonEmptyString(candidate.introVideoUrl);

      const items: ProfileCompletionItem[] = [
        { key: "mandatory", completed: mandatoryComplete },
        { key: "experience", completed: experienceComplete },
        { key: "assessment", completed: assessmentComplete },
        { key: "introVideo", completed: introVideoComplete },
      ];

      const score = computeCandidateProfileScore({
        profilePictureUrl: candidate.profilePictureUrl,
        firstName: userRow?.firstName ?? null,
        lastName: userRow?.lastName ?? null,
        phone: userRow?.phone ?? null,
        residenceCity: candidate.residenceCity,
        availability: candidate.availability,
        jobRegion: candidate.jobRegion,
        agentType: candidate.agentType,
        employmentScope: candidate.employmentScope,
        employmentType: candidate.employmentType,
        leadTypes: candidate.leadTypes,
        languages: candidate.languages,
        baseSalaryExpectation: candidate.baseSalaryExpectation,
        totalSalaryExpectation: candidate.totalSalaryExpectation,
        about: candidate.about,
        achievements: candidate.achievements,
        resumeUrl: candidate.resumeUrl,
        coverLetterUrl: candidate.coverLetterUrl,
        otherFileUrl: candidate.otherFileUrl,
        introVideoUrl: candidate.introVideoUrl,
        assessmentStatus: candidate.assessmentStatus,
        historyCount,
      });

      const payload: ProfileCompletionPayload = {
        role: "CANDIDATE",
        items,
        completed: items.filter((item) => item.completed).length,
        total: items.length,
        score,
      };
      return NextResponse.json(payload);
    }

    if (auth.user.role === UserRole.EMPLOYER) {
      if (!auth.user.employer) {
        return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
      }

      const employer = await prisma.employerProfile.findUnique({
        where: { id: auth.user.employer.id },
        select: {
          onboardingCompleted: true,
          companyName: true,
          website: true,
          industry: true,
          companySize: true,
          contactName: true,
          billingEmail: true,
          billingAddress: true,
          businessIdType: true,
          businessIdValue: true,
          companyRegistrationStatus: true,
          subscription: {
            select: { active: true },
          },
        },
      });

      if (!employer) {
        return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
      }

      const allRequiredComplete =
        isNonEmptyString(employer.companyName) &&
        isNonEmptyString(employer.website) &&
        isNonEmptyString(employer.industry) &&
        isNonEmptyString(employer.companySize);

      const companyProfileComplete = employer.onboardingCompleted || allRequiredComplete;
      const businessBillingComplete =
        isNonEmptyString(employer.contactName) &&
        isNonEmptyString(employer.billingEmail) &&
        isNonEmptyString(employer.billingAddress) &&
        isNonEmptyString(employer.businessIdType) &&
        isNonEmptyString(employer.businessIdValue);
      const companyRegistrationComplete = employer.companyRegistrationStatus === "VERIFIED";
      const subscriptionComplete = Boolean(employer.subscription?.active);

      const items: ProfileCompletionItem[] = [
        { key: "companyProfile", completed: companyProfileComplete },
        { key: "businessBilling", completed: businessBillingComplete },
        { key: "companyRegistration", completed: companyRegistrationComplete },
        { key: "paymentSubscription", completed: subscriptionComplete },
      ];

      const completed = items.filter((item) => item.completed).length;
      const payload: ProfileCompletionPayload = {
        role: "EMPLOYER",
        items,
        completed,
        total: items.length,
        score: computeEmployerProfileScore({ completedItems: completed, totalItems: items.length }),
      };
      return NextResponse.json(payload);
    }

    return NextResponse.json({ error: "Unsupported role" }, { status: 400 });
  } catch (error) {
    logApiError(context, error);
    return NextResponse.json({ error: "Failed to load profile completion." }, { status: 500 });
  }
}
