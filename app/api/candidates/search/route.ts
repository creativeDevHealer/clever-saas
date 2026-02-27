import { Prisma, SubscriptionType, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { candidateSearchQuerySchema } from "@/lib/validators";

export const runtime = "nodejs";

function buildAgentTypeCondition(agentType: string | undefined) {
  if (!agentType) {
    return undefined;
  }

  const normalized = agentType.toLowerCase().trim();
  if (!normalized) {
    return undefined;
  }

  if (normalized === "frontline" || normalized === "front") {
    return {
      agentType: { contains: "front", mode: "insensitive" as const },
    };
  }

  if (normalized === "retail_floor") {
    return {
      agentType: { contains: "retail", mode: "insensitive" as const },
    };
  }

  if (normalized === "hybrid") {
    return {
      agentType: { contains: "hybrid", mode: "insensitive" as const },
    };
  }

  if (normalized === "manager") {
    return {
      agentType: { contains: "manager", mode: "insensitive" as const },
    };
  }

  return {
    agentType: { contains: normalized, mode: "insensitive" as const },
  };
}

function buildContainsCondition(
  field: "employmentType" | "geographicFocus" | "languages" | "employmentExtent" | "leadTypes" | "experienceBracket" | "customerTypes",
  value: string | undefined,
) {
  if (!value) return undefined;
  const normalized = value.toLowerCase().trim();
  if (!normalized || normalized === "all") return undefined;
  return {
    [field]: { contains: normalized, mode: "insensitive" as const },
  };
}

function getPublicCandidateName(fullName: string, hideIdentity: boolean) {
  if (!hideIdentity) {
    return fullName;
  }
  const firstName = fullName.trim().split(/\s+/)[0];
  return firstName || "Anonymous";
}

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/candidates/search");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  const employer = auth.user.employer;
  const subscription = employer?.subscription;

  if (!employer || !subscription || !subscription.active || subscription.planType !== SubscriptionType.PREMIUM) {
    return NextResponse.json(
      { error: "Premium subscription required for manual candidate search" },
      { status: 402 },
    );
  }

  const { searchParams } = new URL(request.url);

  const parsed = candidateSearchQuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    agentType: searchParams.get("agentType") ?? undefined,
    employmentType: searchParams.get("employmentType") ?? undefined,
    geographicFocus: searchParams.get("geographicFocus") ?? undefined,
    languages: searchParams.get("languages") ?? undefined,
    employmentExtent: searchParams.get("employmentExtent") ?? undefined,
    leadTypes: searchParams.get("leadTypes") ?? undefined,
    experienceBracket: searchParams.get("experienceBracket") ?? undefined,
    customerTypes: searchParams.get("customerTypes") ?? undefined,
    minSalary: searchParams.get("minSalary") ?? undefined,
    maxSalary: searchParams.get("maxSalary") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid search filters", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const {
    q,
    agentType,
    employmentType,
    geographicFocus,
    languages,
    employmentExtent,
    leadTypes,
    experienceBracket,
    customerTypes,
    minSalary,
    maxSalary,
  } = parsed.data;
  const agentTypeCondition = buildAgentTypeCondition(agentType);
  const employmentTypeCondition = buildContainsCondition("employmentType", employmentType);
  const geographicFocusCondition = buildContainsCondition("geographicFocus", geographicFocus);
  const languagesCondition = buildContainsCondition("languages", languages);
  const employmentExtentCondition = buildContainsCondition("employmentExtent", employmentExtent);
  const leadTypesCondition = buildContainsCondition("leadTypes", leadTypes);
  const experienceCondition = buildContainsCondition("experienceBracket", experienceBracket);
  const customerTypesCondition = buildContainsCondition("customerTypes", customerTypes);
  const shortlistedOnly =
    searchParams.get("shortlisted") === "1" ||
    searchParams.get("shortlisted") === "true";

  try {
    const andConditions: Prisma.CandidateProfileWhereInput[] = [];
    if (agentTypeCondition) {
      andConditions.push(agentTypeCondition);
    }
    if (employmentTypeCondition) {
      andConditions.push(employmentTypeCondition);
    }
    if (geographicFocusCondition) {
      andConditions.push(geographicFocusCondition);
    }
    if (languagesCondition) {
      andConditions.push(languagesCondition);
    }
    if (employmentExtentCondition) {
      andConditions.push(employmentExtentCondition);
    }
    if (leadTypesCondition) {
      andConditions.push(leadTypesCondition);
    }
    if (experienceCondition) {
      andConditions.push(experienceCondition);
    }
    if (customerTypesCondition) {
      andConditions.push(customerTypesCondition);
    }
    if (q) {
      andConditions.push({
        OR: [
          { user: { fullName: { contains: q, mode: "insensitive" } } },
          { about: { contains: q, mode: "insensitive" } },
          { region: { contains: q, mode: "insensitive" } },
        ],
      });
    }
    if (shortlistedOnly) {
      andConditions.push({
        favorites: {
          some: {
            employerId: employer.id,
          },
        },
      });
    }

    const candidates = await prisma.candidateProfile.findMany({
      where: {
        onboardingCompleted: true,
        baseSalaryExpectation:
          minSalary || maxSalary
            ? {
                gte: minSalary ?? undefined,
                lte: maxSalary ?? undefined,
              }
            : undefined,
        AND: andConditions.length > 0 ? andConditions : undefined,
      },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
        assessment: {
          select: {
            confidenceScore: true,
            objectionHandlingScore: true,
            proactivityScore: true,
            resilienceScore: true,
          },
        },
        favorites: {
          where: {
            employerId: employer.id,
          },
          select: {
            id: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      candidates: candidates.map((candidate) => ({
        id: candidate.id,
        userId: candidate.user.id,
        fullName: getPublicCandidateName(
          candidate.user.fullName,
          candidate.hideCurrentEmployer,
        ),
        email: candidate.hideCurrentEmployer ? null : candidate.user.email,
        agentType: candidate.agentType,
        availability: candidate.availability,
        baseSalaryExpectation: candidate.baseSalaryExpectation,
        totalSalaryExpectation: candidate.totalSalaryExpectation,
        experienceBracket: candidate.experienceBracket,
        customerTypes: candidate.customerTypes,
        region: candidate.region,
        city: candidate.city,
        about: candidate.about,
        assessment: candidate.assessment,
        shortlisted: candidate.favorites.length > 0,
      })),
    });
  } catch (error) {
    logApiError(context, error);
    return NextResponse.json({ error: "Failed to search candidates." }, { status: 500 });
  }
}
