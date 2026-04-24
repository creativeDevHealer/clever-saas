/**
 * Post-credit bucket helpers.
 *
 * Employers hold credits in 4 buckets split by (ad duration × source):
 *
 *   postsTwoWeekOneTime    – 2-week ads, one-time purchase
 *   postsTwoWeekMonthly    – 2-week ads, monthly subscription
 *   postsFourWeekOneTime   – 4-week ads, one-time purchase
 *   postsFourWeekMonthly   – 4-week ads, monthly subscription
 *
 * When the employer publishes a job of duration N:
 *   1. decrement the matching monthly bucket if it has credits
 *   2. otherwise decrement the matching one-time bucket
 *   3. otherwise fail with no credits
 *
 * `tokensRemaining` is maintained as the denormalized sum of all four
 * buckets so older UI readers keep working.
 */

export type PostBucketKey =
  | "postsTwoWeekOneTime"
  | "postsTwoWeekMonthly"
  | "postsFourWeekOneTime"
  | "postsFourWeekMonthly";

export type PostBucketSource = "oneTime" | "monthly";

export function bucketsForDuration(durationWeeks: number): {
  monthly: PostBucketKey;
  oneTime: PostBucketKey;
} | null {
  if (durationWeeks === 2) {
    return { monthly: "postsTwoWeekMonthly", oneTime: "postsTwoWeekOneTime" };
  }
  if (durationWeeks === 4) {
    return { monthly: "postsFourWeekMonthly", oneTime: "postsFourWeekOneTime" };
  }
  return null;
}

export function bucketForPurchase(
  source: PostBucketSource,
  durationWeeks: number,
): PostBucketKey | null {
  const pair = bucketsForDuration(durationWeeks);
  if (!pair) return null;
  return source === "monthly" ? pair.monthly : pair.oneTime;
}

type TxLike = {
  employerSubscription: {
    findUnique: (args: { where: { employerId: string }; select?: Record<string, boolean> }) => Promise<Record<string, number> | null>;
    update: (args: { where: { employerId: string }; data: Record<string, unknown> }) => Promise<unknown>;
  };
};

/**
 * Decrement the first non-empty bucket for the given duration
 * (monthly preferred). Returns the bucket that was used, or null if
 * nothing was available and the caller should fail the publish.
 *
 * Also decrements `tokensRemaining` so the denormalized total stays
 * consistent.
 */
export async function decrementPostBucket(
  tx: TxLike,
  employerId: string,
  durationWeeks: number,
): Promise<PostBucketKey | null> {
  const pair = bucketsForDuration(durationWeeks);
  if (!pair) return null;

  const sub = await tx.employerSubscription.findUnique({
    where: { employerId },
    select: {
      [pair.monthly]: true,
      [pair.oneTime]: true,
    } as Record<string, boolean>,
  });
  if (!sub) return null;

  const monthly = Number(sub[pair.monthly] ?? 0);
  const oneTime = Number(sub[pair.oneTime] ?? 0);

  if (monthly > 0) {
    await tx.employerSubscription.update({
      where: { employerId },
      data: {
        [pair.monthly]: { decrement: 1 },
        tokensRemaining: { decrement: 1 },
      },
    });
    return pair.monthly;
  }
  if (oneTime > 0) {
    await tx.employerSubscription.update({
      where: { employerId },
      data: {
        [pair.oneTime]: { decrement: 1 },
        tokensRemaining: { decrement: 1 },
      },
    });
    return pair.oneTime;
  }
  return null;
}
