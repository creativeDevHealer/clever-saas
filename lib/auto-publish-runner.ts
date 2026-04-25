import { clearAutoPublishIntent, readAutoPublishIntent } from "./auto-publish";

type BillingResponse = {
  subscription?: {
    postsTwoWeekOneTime?: number;
    postsTwoWeekMonthly?: number;
    postsFourWeekOneTime?: number;
    postsFourWeekMonthly?: number;
  } | null;
};

function totalForDuration(sub: BillingResponse["subscription"], weeks: 2 | 4): number {
  if (!sub) return 0;
  return weeks === 2
    ? (sub.postsTwoWeekOneTime ?? 0) + (sub.postsTwoWeekMonthly ?? 0)
    : (sub.postsFourWeekOneTime ?? 0) + (sub.postsFourWeekMonthly ?? 0);
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * After a successful Stripe Embedded Checkout completion, the webhook
 * processes asynchronously — there's no guarantee buckets are credited
 * by the time `onComplete` fires. This helper polls the billing API
 * until the matching duration has stock, then publishes the queued job.
 *
 * @returns
 *  - `"published"` — job was successfully published.
 *  - `"insufficient"` — webhook never credited the bucket within the
 *    polling window.
 *  - `"no-intent"` — there was no auto-publish intent in localStorage.
 *  - `"publish-failed"` — bucket was credited but publish API rejected.
 */
export async function runAutoPublishAfterPayment(options?: {
  pollIntervalMs?: number;
  maxAttempts?: number;
}): Promise<"published" | "insufficient" | "no-intent" | "publish-failed"> {
  const intent = readAutoPublishIntent();
  if (!intent) return "no-intent";

  const interval = options?.pollIntervalMs ?? 2000;
  const maxAttempts = options?.maxAttempts ?? 30; // ~60s default

  let creditsAvailable = false;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch("/api/employer/billing", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as BillingResponse;
        if (totalForDuration(data.subscription, intent.durationWeeks) > 0) {
          creditsAvailable = true;
          break;
        }
      }
    } catch {
      /* network blip — keep polling */
    }
    await wait(interval);
  }

  if (!creditsAvailable) return "insufficient";

  // Clear intent BEFORE the publish API call so a re-render of any
  // listener doesn't double-publish during the network round trip.
  clearAutoPublishIntent();

  try {
    const res = await fetch(`/api/jobs/${intent.jobId}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ durationWeeks: intent.durationWeeks }),
    });
    if (!res.ok) return "publish-failed";
    return "published";
  } catch {
    return "publish-failed";
  }
}
