/**
 * Apply-reminder rules ("שגרו תזכורת להגשת מועמדות").
 *
 * Pure, dependency-free so the employer job card (client) and the API
 * route (server) evaluate exactly the same rules. The server is the
 * authority — the client only uses this to pick which popup / label to
 * show.
 */

/** Job must have been live this long before a reminder can be sent. */
export const APPLY_REMINDER_MIN_LIVE_HOURS = 24;
/** Minimum gap between two sends for the same job. */
export const APPLY_REMINDER_COOLDOWN_HOURS = 48;
/** Free sends per job (lifetime). Paid extra sends can extend this later. */
export const APPLY_REMINDER_FREE_SENDS_PER_JOB = 2;
/** Candidates at or above this match score are reminded. */
export const APPLY_REMINDER_MIN_MATCH_PERCENT = 60;
/** Employer gets a one-time "use the feature" nudge after this long live. */
export const APPLY_REMINDER_NUDGE_AFTER_HOURS = 48;

const HOUR_MS = 60 * 60 * 1000;

export type ApplyReminderStatus =
  /** Job isn't LIVE — the button is not shown. */
  | "not_live"
  /** Live for less than 24h — clicking explains the wait. */
  | "too_early"
  /** Can send now. */
  | "available"
  /** A send happened less than 48h ago. */
  | "cooldown"
  /** All free sends used. */
  | "exhausted";

export type ApplyReminderSummary = {
  /** How many reminders were sent for this job (free + paid). */
  sentCount: number;
  /** How many of those were free. */
  freeSentCount: number;
  /** ISO timestamp of the most recent send, if any. */
  lastSentAt: string | null;
};

export type ApplyReminderState = ApplyReminderSummary & {
  status: ApplyReminderStatus;
  freeLimit: number;
  /** When the button becomes usable (too_early / cooldown), ISO. */
  availableAt: string | null;
};

type DateLike = Date | string | null | undefined;

function toMs(value: DateLike): number | null {
  if (!value) return null;
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function computeApplyReminderState(
  input: {
    isLive: boolean;
    publishedAt: DateLike;
    summary: ApplyReminderSummary | null | undefined;
  },
  now: Date | number = Date.now(),
): ApplyReminderState {
  const nowMs = typeof now === "number" ? now : now.getTime();
  const summary: ApplyReminderSummary = input.summary ?? {
    sentCount: 0,
    freeSentCount: 0,
    lastSentAt: null,
  };
  const base = {
    ...summary,
    freeLimit: APPLY_REMINDER_FREE_SENDS_PER_JOB,
  };

  if (!input.isLive) {
    return { ...base, status: "not_live", availableAt: null };
  }

  const publishedMs = toMs(input.publishedAt);
  if (publishedMs != null) {
    const unlockMs = publishedMs + APPLY_REMINDER_MIN_LIVE_HOURS * HOUR_MS;
    if (nowMs < unlockMs) {
      return { ...base, status: "too_early", availableAt: new Date(unlockMs).toISOString() };
    }
  }

  if (summary.freeSentCount >= APPLY_REMINDER_FREE_SENDS_PER_JOB) {
    return { ...base, status: "exhausted", availableAt: null };
  }

  const lastMs = toMs(summary.lastSentAt);
  if (lastMs != null) {
    const cooldownEndMs = lastMs + APPLY_REMINDER_COOLDOWN_HOURS * HOUR_MS;
    if (nowMs < cooldownEndMs) {
      return { ...base, status: "cooldown", availableAt: new Date(cooldownEndMs).toISOString() };
    }
  }

  return { ...base, status: "available", availableAt: null };
}

/** Whole hours (rounded up, min 1) until `availableAt`. */
export function hoursUntil(availableAt: string | null, now: number = Date.now()): number {
  const ms = toMs(availableAt);
  if (ms == null) return 0;
  return Math.max(1, Math.ceil((ms - now) / HOUR_MS));
}
