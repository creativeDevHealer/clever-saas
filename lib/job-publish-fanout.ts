import { getMatchThreshold } from "./matching";
import { getMatchNotificationThreshold } from "./platform-settings";
import { recalculateJobMatches } from "./match-service";
import { notify } from "./notifications";
import { prisma } from "./prisma";

/** Cap on how many candidates a single publication notifies. */
const MAX_NOTIFIED_CANDIDATES = 200;

export type JobPublishFanoutResult = {
  /** Candidates at or above the notification threshold. */
  matched: number;
  /** Whether notifications were actually dispatched. */
  notified: boolean;
};

/**
 * Everything that has to happen once a job becomes visible to candidates:
 * recompute its match table, then tell the candidates who cleared the
 * notification threshold.
 *
 * Extracted so the employer publish route and the admin panel's "set LIVE"
 * share one pipeline — before this existed, an admin flipping a job to LIVE
 * produced a job that no candidate could ever be matched to.
 *
 * `notifyCandidates: false` recomputes matches but stays silent, which is what
 * you want when back-filling or fixing up a job that candidates were already
 * told about.
 */
export async function fanOutJobPublication(
  jobId: string,
  { notifyCandidates = true }: { notifyCandidates?: boolean } = {},
): Promise<JobPublishFanoutResult> {
  const job = await prisma.jobPosting.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      title: true,
      adVisibility: true,
      employer: { select: { companyName: true, companyAnonymous: true } },
    },
  });
  if (!job) return { matched: 0, notified: false };

  await recalculateJobMatches(prisma, job.id);

  // Who gets told about a new match is the admin-configurable notification
  // threshold (PRD §10.2), which is a different question from the matching
  // engine's own cutoff for what counts as a match at all. The higher of the
  // two wins, so this can never notify people about scores the engine
  // wouldn't call a match.
  const threshold = Math.max(getMatchThreshold(), await getMatchNotificationThreshold());
  const candidateMatches = await prisma.candidateJobMatch.findMany({
    where: { jobId: job.id, scorePercent: { gte: threshold } },
    include: { candidate: { select: { userId: true } } },
    take: MAX_NOTIFIED_CANDIDATES,
  });

  if (!notifyCandidates) {
    return { matched: candidateMatches.length, notified: false };
  }

  const anonymous = job.adVisibility === "Anonymous" || job.employer.companyAnonymous;
  const companyLabel = anonymous ? "" : job.employer.companyName ?? "";

  // Per PRD §1.1 each match ≥50% fires a MATCH_UPDATE. Channels
  // (email/WhatsApp/digest) are resolved per-candidate inside notify().
  await Promise.allSettled(
    candidateMatches.map((match) =>
      notify(match.candidate.userId, {
        type: "MATCH_UPDATE_CANDIDATE",
        title: "יש לך התאמה חדשה",
        body: `משרה חדשה פורסמה: "${job.title}"`,
        jobId: job.id,
        data: {
          jobTitle: job.title,
          companyLabel,
          matchPercent: match.scorePercent,
        },
      }),
    ),
  );

  return { matched: candidateMatches.length, notified: true };
}
