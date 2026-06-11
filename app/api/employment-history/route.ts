import { UserRole } from "@prisma/client";
import { NextResponse, after } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import {
  createApiRequestContext,
  jsonError,
  logApiError,
} from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  MAX_CANDIDATE_EMPLOYMENT_HISTORY,
  refreshCandidateExperience,
  sortEmploymentHistoryDescending,
} from "@/lib/employment-history";
import { recalculateCandidateMatchesAndNotify } from "@/lib/match-service";
import { serializeMultiSelect } from "@/lib/matching-criteria";
import { prisma } from "@/lib/prisma";
import { employmentHistoryCreateSchema } from "@/lib/validators";

export const runtime = "nodejs";

const normalizeCustomerTypes = (value: string | string[] | null | undefined) => {
  if (Array.isArray(value)) {
    const serialized = serializeMultiSelect(value);
    return serialized || "none_unknown";
  }
  const trimmed = value?.trim() ?? "";
  return trimmed || "none_unknown";
};

const normalizeText = (value: string) => value.trim();

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/employment-history");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  try {
    const entries = await prisma.employmentHistory.findMany({
      where: { candidateId: auth.user.candidate.id },
    });

    const mapped = entries.map((entry) => ({
      id: entry.id,
      startMonth: entry.startMonth,
      startYear: entry.startYear,
      endMonth: entry.endMonth,
      endYear: entry.endYear,
      isCurrent: entry.isCurrent,
      companyName: entry.companyName,
      companySells: entry.companySells,
      averageDealSize: entry.averageDealSize,
      leadOrigin: entry.leadOrigin,
      customerTypes: entry.customerTypes,
      salesInteractionFormat: entry.salesInteractionFormat,
      roleTitle: entry.roleTitle,
    }));

    return NextResponse.json({
      entries: sortEmploymentHistoryDescending(mapped),
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/employment-history");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing" }, { status: 404 });
  }

  const parsed = await parseBody(request, employmentHistoryCreateSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const existingCount = await prisma.employmentHistory.count({
      where: { candidateId: auth.user.candidate.id },
    });
    if (existingCount >= MAX_CANDIDATE_EMPLOYMENT_HISTORY) {
      return jsonError(
        context,
        400,
        `You can add up to ${MAX_CANDIDATE_EMPLOYMENT_HISTORY} employment history entries.`,
      );
    }

    const body = parsed.data;
    const isCurrent = body.isCurrent ?? false;
    const endMonth = isCurrent ? null : body.endMonth ?? null;
    const endYear = isCurrent ? null : body.endYear ?? null;

    if (!isCurrent && endMonth != null && endYear != null) {
      const startIndex = body.startYear * 12 + (body.startMonth - 1);
      const endIndex = endYear * 12 + (endMonth - 1);
      if (endIndex < startIndex) {
        return jsonError(context, 400, "End date cannot be earlier than start date.");
      }
    }

    const created = await prisma.employmentHistory.create({
      data: {
        candidateId: auth.user.candidate.id,
        startMonth: body.startMonth,
        startYear: body.startYear,
        endMonth,
        endYear,
        isCurrent,
        companyName: normalizeText(body.companyName),
        companySells: normalizeText(body.companySells),
        averageDealSize: normalizeText(body.averageDealSize),
        leadOrigin: normalizeText(body.leadOrigin),
        customerTypes: normalizeCustomerTypes(body.customerTypes),
        salesInteractionFormat: normalizeText(body.salesInteractionFormat),
        roleTitle: normalizeText(body.roleTitle),
      },
    });

    const derived = await refreshCandidateExperience(
      prisma,
      auth.user.candidate.id,
    );

    const candidateId = auth.user.candidate.id;
    after(async () => {
      try {
        await recalculateCandidateMatchesAndNotify(prisma, candidateId);
      } catch (error) {
        logApiError(context, error, { phase: "post-response-match-recalc" });
      }
    });

    return NextResponse.json(
      {
        entry: created,
        experienceBracket: derived.experienceBracket,
        customerTypes: derived.customerTypes,
      },
      { status: 201 },
    );
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
