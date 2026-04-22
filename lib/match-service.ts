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

  if (!liveJobs.length) {
    await prisma.candidateJobMatch.deleteMany({ where: { candidateId } });
    return;
  }

  const rows = liveJobs.map((job) => ({
    candidateId,
    jobId: job.id,
    scorePercent: calculateMatchPercent({ candidate, job }),
  }));

  await prisma.$transaction([
    prisma.candidateJobMatch.deleteMany({ where: { candidateId } }),
    prisma.candidateJobMatch.createMany({ data: rows }),
  ]);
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

  if (!candidates.length) {
    await prisma.candidateJobMatch.deleteMany({ where: { jobId } });
    return;
  }

  const candidateIds = candidates.map((c) => c.id);
  const allHistory = await prisma.employmentHistory.findMany({
    where: { candidateId: { in: candidateIds } },
  });
  const historyByCandidate = new Map<string, typeof allHistory>();
  for (const h of allHistory) {
    const list = historyByCandidate.get(h.candidateId) ?? [];
    list.push(h);
    historyByCandidate.set(h.candidateId, list);
  }

  const rows: { candidateId: string; jobId: string; scorePercent: number }[] = [];
  for (const row of candidates) {
    const history = historyByCandidate.get(row.id) ?? [];
    const experienceBracket = computeExperienceBracket(history);
    const customerTypes = computeCustomerTypes(history);
    const candidate = { ...row, experienceBracket, customerTypes };
    if (!isCandidateMatchingEligible(candidate)) continue;
    rows.push({
      candidateId: candidate.id,
      jobId: job.id,
      scorePercent: calculateMatchPercent({ candidate, job }),
    });
  }

  await prisma.$transaction([
    prisma.candidateJobMatch.deleteMany({ where: { jobId } }),
    ...(rows.length ? [prisma.candidateJobMatch.createMany({ data: rows })] : []),
  ]);
}
