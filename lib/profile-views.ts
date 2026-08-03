import { prisma } from "./prisma";

/**
 * View tracking for the marketplace-health smart lists (PRD §2).
 *
 * Both counters are best-effort: a failed write must never break the page
 * the visitor came to see, so every function here swallows its errors.
 * These feed ranking lists, not billing.
 */

/**
 * Repeat views by the same employer inside this window don't count.
 *
 * The employer's candidate-profile modal refetches whenever they reject,
 * un-reject or mark a candidate not-relevant, and reopening the modal
 * refetches too. Without a window those interactions would inflate the
 * exact metric §2.2 ranks on ("high profile views, low invites") and make
 * the busiest employers look like the most-viewed candidates.
 */
const VIEW_DEDUPE_WINDOW_MS = 30 * 60 * 1000;

/**
 * Record that an employer opened a candidate's full profile.
 *
 * `employerId` is an EmployerProfile id and `candidateId` a
 * CandidateProfile id — matching every other employer↔candidate join
 * table (favorites, invitations, rejections).
 */
export async function recordCandidateProfileView(input: {
  employerId: string;
  candidateId: string;
}): Promise<void> {
  try {
    const now = new Date();
    const cutoff = new Date(now.getTime() - VIEW_DEDUPE_WINDOW_MS);

    // Bump only if this pair hasn't been counted recently. updateMany is
    // used rather than update so a miss is a no-op row count instead of a
    // thrown RecordNotFound, which lets the create below handle first views.
    const bumped = await prisma.candidateProfileView.updateMany({
      where: {
        employerId: input.employerId,
        candidateId: input.candidateId,
        lastViewedAt: { lt: cutoff },
      },
      data: { viewCount: { increment: 1 }, lastViewedAt: now },
    });

    if (bumped.count > 0) return;

    // Either the first ever view, or a repeat inside the window. Try to
    // create; a unique-constraint violation means it was a repeat, which is
    // exactly the case we want to ignore.
    await prisma.candidateProfileView
      .create({
        data: {
          employerId: input.employerId,
          candidateId: input.candidateId,
          firstViewedAt: now,
          lastViewedAt: now,
        },
      })
      .catch(() => {
        /* Already exists and was viewed recently — nothing to count. */
      });
  } catch (err) {
    console.error("[profile-views] failed to record candidate profile view", err);
  }
}

/**
 * Increment a job's view counter.
 *
 * `viewerEmployerId` is passed so an employer refreshing their own advert
 * doesn't inflate it — a job whose only views are its author's would
 * otherwise show up in "high views, low applications" (PRD §2.1).
 */
export async function recordJobView(input: {
  jobId: string;
  ownerEmployerId: string;
  viewerEmployerId?: string | null;
}): Promise<void> {
  if (input.viewerEmployerId && input.viewerEmployerId === input.ownerEmployerId) return;

  try {
    await prisma.jobPosting.update({
      where: { id: input.jobId },
      data: { viewsCount: { increment: 1 } },
    });
  } catch (err) {
    console.error("[profile-views] failed to record job view", err);
  }
}
