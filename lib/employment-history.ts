import { PrismaClient } from "@prisma/client";

import { computeCustomerTypes, computeExperienceBracket } from "./experience";
import { recalculateCandidateMatches } from "./match-service";

type HistoryInput = {
  startMonth: number;
  startYear: number;
  endMonth: number | null;
  endYear: number | null;
  isCurrent: boolean;
  customerTypes: string;
};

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

  await prisma.candidateProfile.update({
    where: { id: candidateId },
    data: {
      experienceBracket,
      customerTypes,
    },
  });

  await recalculateCandidateMatches(prisma, candidateId);

  return { experienceBracket, customerTypes };
}
