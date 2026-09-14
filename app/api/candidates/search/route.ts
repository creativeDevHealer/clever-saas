import { Prisma, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { visibleCandidateWhere } from "@/lib/account-visibility";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { computeCustomerTypes, computeExperienceBracket } from "@/lib/experience";
import { buildPageResult, parsePagination } from "@/lib/pagination";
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
  field: "employmentType" | "jobRegion" | "languages" | "employmentScope" | "leadTypes",
  value: string | undefined,
) {
  if (!value) return undefined;
  const normalized = value.toLowerCase().trim();
  if (!normalized || normalized === "all") return undefined;
  return {
    [field]: { contains: normalized, mode: "insensitive" as const },
  } as any;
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

  // Candidate-database access is gated on an active subscription, bought
  // via Tranzila on the Billing page. `active` is flipped off by the
  // webhook / expiry job — we trust it as the single source of truth.
  if (!employer || !subscription?.active) {
    return NextResponse.json(
      { error: "Active subscription required for candidate database search" },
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
  const geographicFocusCondition = buildContainsCondition("jobRegion", geographicFocus);
  const languagesCondition = buildContainsCondition("languages", languages);
  const employmentExtentCondition = buildContainsCondition("employmentScope", employmentExtent);
  const leadTypesCondition = buildContainsCondition("leadTypes", leadTypes);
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
    if (q) {
      andConditions.push({
        OR: [
          { user: { fullName: { contains: q, mode: "insensitive" } } },
          { residenceCity: { contains: q, mode: "insensitive" } },
          { jobRegion: { contains: q, mode: "insensitive" } } as any,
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

    const paginationParams = parsePagination(searchParams, { defaultPageSize: 20, maxPageSize: 100 });

    const candidatesRaw = await prisma.candidateProfile.findMany({
      where: {
        onboardingCompleted: true,
        // Candidates who opted out of the paid database aren't exposed to
        // search at all. Default is opt-in for existing rows.
        databaseOptIn: true,
        // Suspended / banned / deleted candidates are hidden.
        ...visibleCandidateWhere,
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
          select: { id: true, fullName: true, firstName: true, lastName: true, email: true, phone: true },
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
        employmentHistory: {
          select: {
            startMonth: true,
            startYear: true,
            endMonth: true,
            endYear: true,
            isCurrent: true,
            customerTypes: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      skip: paginationParams.skip,
      take: paginationParams.take,
    });
    const candidatesPage = buildPageResult(candidatesRaw, paginationParams);
    const candidates = candidatesPage.items;

    type CandidateItem = (typeof candidates)[number];
    const candidateIds = candidates.map((c: CandidateItem) => c.id);
    const conversations = await prisma.conversation.findMany({
      where: {
        employerId: employer.id,
        candidateId: { in: candidateIds },
        jobId: null,
      },
      select: {
        id: true,
        candidateId: true,
        jobId: true,
      },
    });

    type ConversationItem = (typeof conversations)[number];
    const conversationIds = conversations.map((c: ConversationItem) => c.id);
    const messagesWithEmployer = conversationIds.length
      ? await prisma.message.findMany({
        where: {
          conversationId: { in: conversationIds },
          senderId: auth.user.id,
        },
        select: {
          conversationId: true,
        },
        distinct: ["conversationId"],
      })
      : [];

    type MessageItem = (typeof messagesWithEmployer)[number];
    const conversationIdsWithMessages = new Set(messagesWithEmployer.map((m: MessageItem) => m.conversationId));
    const conversationKeysWithMessages = new Set<string>();
    for (const conversation of conversations) {
      if (conversationIdsWithMessages.has(conversation.id)) {
        conversationKeysWithMessages.add(`${conversation.candidateId}:${conversation.jobId ?? "null"}`);
      }
    }

    return NextResponse.json({
      page: candidatesPage.page,
      pageSize: candidatesPage.pageSize,
      hasMore: candidatesPage.hasMore,
      candidates: candidates.map((candidate) => {
        const history = candidate.employmentHistory.map((e) => ({
          startMonth: e.startMonth,
          startYear: e.startYear,
          endMonth: e.endMonth,
          endYear: e.endYear,
          isCurrent: e.isCurrent,
          customerTypes: e.customerTypes,
        }));
        const experienceBracket = computeExperienceBracket(history);
        const customerTypes = computeCustomerTypes(history);
        // PRD §2.1: subscribers get full identity for opted-in
        // candidates. The route is already gated on
        // `subscription.active`, and the search filter requires
        // `databaseOptIn: true`, so reaching this point implies both.
        return {
          id: candidate.id,
          userId: candidate.user.id,
          fullName: candidate.user.fullName,
          email: candidate.user.email,
          phone: candidate.user.phone,
          profilePictureUrl: candidate.profilePictureUrl ?? null,
          agentType: candidate.agentType,
          availability: candidate.availability,
          baseSalaryExpectation: candidate.baseSalaryExpectation,
          totalSalaryExpectation: candidate.totalSalaryExpectation,
          jobRegion: (candidate as any).jobRegion,
          residenceCity: (candidate as any).residenceCity,
          assessment: candidate.assessment,
          shortlisted: candidate.favorites.length > 0,
          experienceBracket,
          customerTypes,
          hasConversation: conversationKeysWithMessages.has(`${candidate.id}:null`),
        };
      }),
    });
  } catch (error) {
    logApiError(context, error);
    return NextResponse.json({ error: "Failed to search candidates." }, { status: 500 });
  }
}
