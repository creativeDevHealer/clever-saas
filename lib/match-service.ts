import { JobStatus, PrismaClient } from "@prisma/client";

import { calculateMatchPercent, isCandidateMatchingEligible } from "./matching";

export async function recalculateCandidateMatches(
  prisma: PrismaClient,
  candidateId: string,
) {
  const candidate = await prisma.candidateProfile.findUnique({
    where: { id: candidateId },
  });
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

  for (const candidate of candidates) {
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
