import { PrismaClient } from "@prisma/client";

import { computeCustomerTypes, computeExperienceBracket } from "./experience";

/** Maximum employment history rows per candidate (most recent roles). */
export const MAX_CANDIDATE_EMPLOYMENT_HISTORY = 3;

export type EmploymentHistorySortable = {
  startMonth: number;
  startYear: number;
  endMonth: number | null;
  endYear: number | null;
  isCurrent: boolean;
};

/**
 * Most recent first: current role(s), then by end date (newest end first), then by start date.
 */
export function sortEmploymentHistoryDescending<T extends EmploymentHistorySortable>(entries: T[]): T[] {
  const sortKey = (e: EmploymentHistorySortable) => {
    if (e.isCurrent) {
      return Number.MAX_SAFE_INTEGER;
    }
    if (e.endYear != null && e.endMonth != null) {
      return e.endYear * 12 + e.endMonth;
    }
    return e.startYear * 12 + e.startMonth;
  };

  return [...entries].sort((a, b) => {
    const kb = sortKey(b);
    const ka = sortKey(a);
    if (kb !== ka) {
      return kb - ka;
    }
    const bs = b.startYear * 12 + b.startMonth;
    const as = a.startYear * 12 + a.startMonth;
    return bs - as;
  });
}

type HistoryInput = {
  startMonth: number;
  startYear: number;
  endMonth: number | null;
  endYear: number | null;
  isCurrent: boolean;
  customerTypes: string;
};

/**
 * Compute the candidate's derived experience fields (used by the UI
 * immediately after a save). Does NOT recalculate matches — that's
 * slow (scans every live job + rewrites the candidate's match table)
 * and is the caller's responsibility to schedule via `after()` so the
 * API can respond without waiting.
 */
export async function refreshCandidateExperience(
  prisma: PrismaClient,
  candidateId: string,
) {
  const entries = await prisma.employmentHistory.findMany({
    where: { candidateId },
  });

  const history: HistoryInput[] = entries.map((entry) => ({
    startMonth: entry.startMonth,
    startYear: entry.startYear,
    endMonth: entry.endMonth,
    endYear: entry.endYear,
    isCurrent: entry.isCurrent,
    customerTypes: entry.customerTypes,
  }));

  const experienceBracket = computeExperienceBracket(history);
  const customerTypes = computeCustomerTypes(history);

  return { experienceBracket, customerTypes };
}
