/**
 * Auto-publish intent — stored in localStorage so a job the employer
 * tried to publish before they had credits can be republished
 * automatically once the purchase completes. Persists across the
 * Stripe redirect round-trip.
 *
 * TTL: 30 minutes. We expire stale intents so an abandoned purchase
 * doesn't trigger a surprise publish days later.
 */

const STORAGE_KEY = "clever:autoPublishIntent";
const TTL_MS = 30 * 60 * 1000;

export type AutoPublishIntent = {
  jobId: string;
  durationWeeks: 2 | 4;
  timestamp: number;
};

export function rememberAutoPublishIntent(jobId: string, durationWeeks: 2 | 4): void {
  if (typeof window === "undefined") return;
  try {
    const payload: AutoPublishIntent = { jobId, durationWeeks, timestamp: Date.now() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* quota / private mode — ignore, retry flow just won't fire */
  }
}

export function readAutoPublishIntent(): AutoPublishIntent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AutoPublishIntent;
    if (
      !parsed ||
      typeof parsed.jobId !== "string" ||
      (parsed.durationWeeks !== 2 && parsed.durationWeeks !== 4) ||
      typeof parsed.timestamp !== "number"
    ) {
      clearAutoPublishIntent();
      return null;
    }
    if (Date.now() - parsed.timestamp > TTL_MS) {
      clearAutoPublishIntent();
      return null;
    }
    return parsed;
  } catch {
    clearAutoPublishIntent();
    return null;
  }
}

export function clearAutoPublishIntent(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
