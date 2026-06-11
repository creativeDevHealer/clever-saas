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
import { refreshCandidateExperience } from "@/lib/employment-history";
import { recalculateCandidateMatchesAndNotify } from "@/lib/match-service";
import { serializeMultiSelect } from "@/lib/matching-criteria";
import { prisma } from "@/lib/prisma";
import { employmentHistoryUpdateSchema } from "@/lib/validators";

type Params = {
  params: Promise<{ id: string }>;
};

export const runtime = "nodejs";

const normalizeCustomerTypes = (value: string | string[] | null | undefined) => {
  if (Array.isArray(value)) {
    const serialized = serializeMultiSelect(value);
    return serialized || "none_unknown";
  }
  const trimmed = value?.trim() ?? "";
  return trimmed || "none_unknown";
};

const normalizeText = (value: string | undefined) => (value ?? "").trim();

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/employment-history/[id]");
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

  const { id } = await params;
  const parsed = await parseBody(request, employmentHistoryUpdateSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  if (Object.keys(parsed.data).length === 0) {
    return jsonError(context, 400, "No fields provided to update.");
  }

  try {
    const existing = await prisma.employmentHistory.findUnique({
      where: { id },
      select: {
        id: true,
        candidateId: true,
        startMonth: true,
        startYear: true,
        endMonth: true,
        endYear: true,
        isCurrent: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Employment history not found" }, { status: 404 });
    }

    if (existing.candidateId !== auth.user.candidate.id) {
      return forbiddenResponse("Not allowed to edit this entry.");
    }

    const hasOwn = (key: keyof typeof parsed.data) =>
      Object.prototype.hasOwnProperty.call(parsed.data, key);

    const nextIsCurrent = hasOwn("isCurrent")
      ? parsed.data.isCurrent ?? false
      : existing.isCurrent;
    const nextStartMonth = hasOwn("startMonth")
      ? parsed.data.startMonth ?? existing.startMonth
      : existing.startMonth;
    const nextStartYear = hasOwn("startYear")
      ? parsed.data.startYear ?? existing.startYear
      : existing.startYear;

    let nextEndMonth = nextIsCurrent ? null : existing.endMonth;
    let nextEndYear = nextIsCurrent ? null : existing.endYear;

    if (!nextIsCurrent) {
      if (hasOwn("endMonth")) {
        nextEndMonth = parsed.data.endMonth ?? null;
      }
      if (hasOwn("endYear")) {
        nextEndYear = parsed.data.endYear ?? null;
      }
    }

    if (!nextIsCurrent && nextEndMonth != null && nextEndYear != null) {
      const startIndex = nextStartYear * 12 + (nextStartMonth - 1);
      const endIndex = nextEndYear * 12 + (nextEndMonth - 1);
      if (endIndex < startIndex) {
        return jsonError(context, 400, "End date cannot be earlier than start date.");
      }
    }

    const data: Record<string, unknown> = {};

    if (hasOwn("startMonth"))
      data.startMonth = parsed.data.startMonth ?? existing.startMonth;
    if (hasOwn("startYear")) data.startYear = parsed.data.startYear ?? existing.startYear;
    if (hasOwn("isCurrent")) data.isCurrent = parsed.data.isCurrent ?? false;

    if (nextIsCurrent) {
      data.endMonth = null;
      data.endYear = null;
    } else {
      if (hasOwn("endMonth")) data.endMonth = parsed.data.endMonth ?? null;
      if (hasOwn("endYear")) data.endYear = parsed.data.endYear ?? null;
    }

    if (hasOwn("companyName") && parsed.data.companyName !== undefined) {
      data.companyName = normalizeText(parsed.data.companyName);
    }
    if (hasOwn("companySells") && parsed.data.companySells !== undefined) {
      data.companySells = normalizeText(parsed.data.companySells);
    }
    if (hasOwn("averageDealSize") && parsed.data.averageDealSize !== undefined) {
      data.averageDealSize = normalizeText(parsed.data.averageDealSize);
    }
    if (hasOwn("leadOrigin") && parsed.data.leadOrigin !== undefined) {
      data.leadOrigin = normalizeText(parsed.data.leadOrigin);
    }
    if (hasOwn("customerTypes"))
      data.customerTypes = normalizeCustomerTypes(parsed.data.customerTypes);
    if (
      hasOwn("salesInteractionFormat") &&
      parsed.data.salesInteractionFormat !== undefined
    ) {
      data.salesInteractionFormat = normalizeText(parsed.data.salesInteractionFormat);
    }
    if (hasOwn("roleTitle") && parsed.data.roleTitle !== undefined) {
      data.roleTitle = normalizeText(parsed.data.roleTitle);
    }

    const updated = await prisma.employmentHistory.update({
      where: { id },
      data,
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

    return NextResponse.json({
      entry: updated,
      experienceBracket: derived.experienceBracket,
      customerTypes: derived.customerTypes,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const context = createApiRequestContext(_request, "/api/employment-history/[id]");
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

  const { id } = await params;

  try {
    const existing = await prisma.employmentHistory.findUnique({
      where: { id },
      select: { id: true, candidateId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Employment history not found" }, { status: 404 });
    }

    if (existing.candidateId !== auth.user.candidate.id) {
      return forbiddenResponse("Not allowed to delete this entry.");
    }

    await prisma.employmentHistory.delete({ where: { id } });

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

    return NextResponse.json({
      success: true,
      experienceBracket: derived.experienceBracket,
      customerTypes: derived.customerTypes,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
