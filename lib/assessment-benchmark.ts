import type { Prisma, PrismaClient } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  defaultNationalAverages,
  PROFESSIONAL_SALES_MODEL_KEYS,
  smoothedNationalAveragePercent,
  type ProfessionalSalesModelScores,
  type ProfessionalSalesNationalAverages,
} from "@/lib/static-professional-sales-assessment";

type PrismaTxClient =
  | PrismaClient
  | Prisma.TransactionClient;

export async function getNationalAverages(
  client: PrismaTxClient = prisma,
): Promise<ProfessionalSalesNationalAverages> {
  const rows = await client.assessmentBenchmarkStat.findMany();
  const byDim = new Map(rows.map((row) => [row.dimension, row]));
  const averages = defaultNationalAverages();
  for (const key of PROFESSIONAL_SALES_MODEL_KEYS) {
    const row = byDim.get(key);
    if (row && row.responses > 0) {
      averages[key] = smoothedNationalAveragePercent(row.totalScore, row.responses);
    }
  }
  return averages;
}

export async function recordAssessmentForBenchmark(
  client: PrismaTxClient,
  modelScores: ProfessionalSalesModelScores,
): Promise<void> {
  await Promise.all(
    PROFESSIONAL_SALES_MODEL_KEYS.map((key) =>
      client.assessmentBenchmarkStat.upsert({
        where: { dimension: key },
        create: {
          dimension: key,
          totalScore: modelScores[key],
          responses: 1,
        },
        update: {
          totalScore: { increment: modelScores[key] },
          responses: { increment: 1 },
        },
      }),
    ),
  );
}
