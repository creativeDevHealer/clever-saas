import { JobStatus, PrismaClient } from "@prisma/client";

import { computeCustomerTypes, computeExperienceBracket } from "./experience";
import { calculateMatchPercent, isCandidateMatchingEligible } from "./matching";

async function candidateWithMatchFields(prisma: PrismaClient, candidateId: string) {
  const candidate = await prisma.candidateProfile.findUnique({
    where: { id: candidateId },
  });
  if (!candidate) return null;
  const history = await prisma.employmentHistory.findMany({
    where: { candidateId },
  });
  const experienceBracket = computeExperienceBracket(history);
  const customerTypes = computeCustomerTypes(history);
  return { ...candidate, experienceBracket, customerTypes };
}

export async function recalculateCandidateMatches(
  prisma: PrismaClient,
  candidateId: string,
) {
  const candidate = await candidateWithMatchFields(prisma, candidateId);
  if (!candidate) return;
  if (!isCandidateMatchingEligible(candidate)) return;

  const liveJobs = await prisma.jobPosting.findMany({
    where: { status: JobStatus.LIVE },
  });

  if (!liveJobs.length) return;

  for (const job of liveJobs) {
    const scorePercent = calculateMatchPercent({ candidate, job });
    await prisma.candidateJobMatch.upsert({
      where: {
        candidateId_jobId: {
          candidateId,
          jobId: job.id,
        },
      },
      update: {
        scorePercent,
      },
      create: {
        candidateId,
        jobId: job.id,
        scorePercent,
      },
    });
  }
}

export async function recalculateJobMatches(
  prisma: PrismaClient,
  jobId: string,
) {
  const job = await prisma.jobPosting.findUnique({
    where: { id: jobId },
  });
  if (!job) return;

  const candidates = await prisma.candidateProfile.findMany({
    where: { onboardingCompleted: true },
  });

  const candidateIds = candidates.map((c) => c.id);
  const allHistory =
    candidateIds.length > 0
      ? await prisma.employmentHistory.findMany({
          where: { candidateId: { in: candidateIds } },
        })
      : [];
  const historyByCandidate = new Map<string, typeof allHistory>();
  for (const h of allHistory) {
    const list = historyByCandidate.get(h.candidateId) ?? [];
    list.push(h);
    historyByCandidate.set(h.candidateId, list);
  }

  for (const row of candidates) {
    const history = historyByCandidate.get(row.id) ?? [];
    const experienceBracket = computeExperienceBracket(history);
    const customerTypes = computeCustomerTypes(history);
    const candidate = { ...row, experienceBracket, customerTypes };
    if (!isCandidateMatchingEligible(candidate)) {
      continue;
    }
    const scorePercent = calculateMatchPercent({ candidate, job });
    await prisma.candidateJobMatch.upsert({
      where: {
        candidateId_jobId: {
          candidateId: candidate.id,
          jobId: job.id,
        },
      },
      update: {
        scorePercent,
      },
      create: {
        candidateId: candidate.id,
        jobId: job.id,
        scorePercent,
      },
    });
  }
}

