/**
 * Server side of the employer "שגרו תזכורת להגשת מועמדות" feature.
 *
 * Rules live in lib/apply-reminder-rules.ts (shared with the job card).
 * This module owns:
 *   - the durable "candidate applied once" marker (CandidateJobApplyHistory),
 *   - per-job send summaries for the employer jobs list,
 *   - recipient selection,
 *   - claiming a send slot race-safely and fanning out the notifications.
 */

import { JobStatus, Prisma, UserRole, type PrismaClient } from "@prisma/client";

import { isVisibleAccountStatus, visibleCandidateWhere } from "@/lib/account-visibility";
import {
  APPLY_REMINDER_MIN_MATCH_PERCENT,
  computeApplyReminderState,
  type ApplyReminderState,
  type ApplyReminderSummary,
} from "@/lib/apply-reminder-rules";
import { notify, type NotifyPayload } from "@/lib/notifications";
import { prisma as defaultPrisma } from "@/lib/prisma";

type Tx = PrismaClient | Prisma.TransactionClient;

/** Concurrent notify() calls per batch — keeps DB pool / mail API calm. */
const FANOUT_BATCH_SIZE = 10;

/**
 * Record that a candidate applied to a job. Idempotent; best-effort (logs
 * and swallows errors so it can never break the apply / withdraw flow).
 */
export async function recordCandidateApplied(
  client: Tx,
  candidateId: string,
  jobId: string,
): Promise<void> {
  try {
    await client.candidateJobApplyHistory.upsert({
      where: { candidateId_jobId: { candidateId, jobId } },
      create: { candidateId, jobId },
      update: {},
    });
  } catch (err) {
    console.error("[apply-reminders] failed to record apply history", { candidateId, jobId, err });
  }
}

/** Send summaries keyed by job id. Jobs with no sends are absent. */
export async function getApplyReminderSummaries(
  jobIds: string[],
  client: Tx = defaultPrisma,
): Promise<Map<string, ApplyReminderSummary>> {
  if (!jobIds.length) return new Map<string, ApplyReminderSummary>();
  const rows = await client.jobApplyReminderSend.findMany({
    where: { jobId: { in: jobIds } },
    select: { jobId: true, sentAt: true, isFree: true },
  });
  return summarizeApplyReminderSends(rows);
}

/**
 * Send summaries for every job of one employer, keyed by job id. Filters
 * through the job relation so callers can run it in parallel with the jobs
 * query instead of waiting for the job ids first.
 */
export async function getApplyReminderSummariesForEmployer(
  employerId: string,
  client: Tx = defaultPrisma,
): Promise<Map<string, ApplyReminderSummary>> {
  const rows = await client.jobApplyReminderSend.findMany({
    where: { job: { employerId } },
    select: { jobId: true, sentAt: true, isFree: true },
  });
  return summarizeApplyReminderSends(rows);
}

function summarizeApplyReminderSends(
  rows: Array<{ jobId: string; sentAt: Date; isFree: boolean }>,
): Map<string, ApplyReminderSummary> {
  const result = new Map<string, ApplyReminderSummary>();
  for (const row of rows) {
    const current = result.get(row.jobId) ?? { sentCount: 0, freeSentCount: 0, lastSentAt: null };
    current.sentCount += 1;
    if (row.isFree) current.freeSentCount += 1;
    const iso = row.sentAt.toISOString();
    if (!current.lastSentAt || iso > current.lastSentAt) current.lastSentAt = iso;
    result.set(row.jobId, current);
  }
  return result;
}

/**
 * Candidates who should get a reminder for this job:
 *   - match score ≥ 60% (CandidateJobMatch),
 *   - visible account (ACTIVE / INACTIVE), onboarding completed,
 *   - never applied — no current Application AND no CandidateJobApplyHistory
 *     row (which survives withdrawals),
 *   - not rejected by the employer for this job (they can't apply anyway),
 *   - not marked "not relevant" by either side for this job.
 * Channel preferences (email / WhatsApp opt-outs, WhatsApp consent) are
 * applied per recipient inside notify().
 */
export async function findApplyReminderRecipients(
  jobId: string,
  client: Tx = defaultPrisma,
): Promise<Array<{ userId: string; scorePercent: number }>> {
  const matches = await client.candidateJobMatch.findMany({
    where: {
      jobId,
      scorePercent: { gte: APPLY_REMINDER_MIN_MATCH_PERCENT },
      candidate: {
        onboardingCompleted: true,
        user: { ...visibleCandidateWhere.user, role: UserRole.CANDIDATE },
        applications: { none: { jobId } },
        applyHistory: { none: { jobId } },
        employerJobRejections: { none: { jobId } },
        notRelevantMarks: { none: { jobId } },
        employerNotRelevantMarks: { none: { jobId } },
      },
    },
    select: { scorePercent: true, candidate: { select: { userId: true } } },
  });
  return matches.map((m) => ({ userId: m.candidate.userId, scorePercent: m.scorePercent }));
}

export type SendApplyReminderResult =
  | {
      ok: true;
      recipientCount: number;
      state: ApplyReminderState;
      /**
       * Sends the notifications. Run it after the response (next/server
       * `after`) so the employer isn't kept waiting on email/WhatsApp.
       */
      dispatch: () => Promise<void>;
    }
  | {
      ok: false;
      code: "NOT_FOUND" | "FORBIDDEN" | "NOT_AVAILABLE" | "CONFLICT";
      state?: ApplyReminderState;
    };

async function loadState(
  client: Tx,
  job: { id: string; status: JobStatus; publishedAt: Date | null },
): Promise<{ state: ApplyReminderState; maxSequence: number }> {
  const sends = await client.jobApplyReminderSend.findMany({
    where: { jobId: job.id },
    select: { sentAt: true, isFree: true, sequence: true },
  });
  const summary: ApplyReminderSummary = { sentCount: 0, freeSentCount: 0, lastSentAt: null };
  let maxSequence = 0;
  for (const s of sends) {
    summary.sentCount += 1;
    if (s.isFree) summary.freeSentCount += 1;
    const iso = s.sentAt.toISOString();
    if (!summary.lastSentAt || iso > summary.lastSentAt) summary.lastSentAt = iso;
    maxSequence = Math.max(maxSequence, s.sequence);
  }
  const state = computeApplyReminderState({
    isLive: job.status === JobStatus.LIVE,
    publishedAt: job.publishedAt,
    summary,
  });
  return { state, maxSequence };
}

/** Current reminder state for one job (used by GET and after a send). */
export async function getApplyReminderState(
  job: { id: string; status: JobStatus; publishedAt: Date | null },
  client: Tx = defaultPrisma,
): Promise<ApplyReminderState> {
  return (await loadState(client, job)).state;
}

/**
 * Send an apply reminder for `jobId` on behalf of `employerId`.
 *
 * Rules are re-checked server side. The send slot is claimed inside a
 * transaction with a unique (jobId, sequence) constraint, so a double
 * click / two tabs racing produce exactly one send — the loser gets
 * CONFLICT. When there are no eligible candidates nothing is recorded
 * (the employer keeps their free send) and recipientCount is 0.
 */
export async function sendApplyReminder(input: {
  jobId: string;
  employerId: string;
  sentById: string | null;
  client?: PrismaClient;
}): Promise<SendApplyReminderResult> {
  const client = input.client ?? defaultPrisma;

  const job = await client.jobPosting.findUnique({
    where: { id: input.jobId },
    select: {
      id: true,
      title: true,
      status: true,
      publishedAt: true,
      employerId: true,
      adVisibility: true,
      employer: {
        select: {
          companyName: true,
          companyAnonymous: true,
          user: { select: { status: true } },
        },
      },
    },
  });
  if (!job) return { ok: false, code: "NOT_FOUND" };
  if (job.employerId !== input.employerId) return { ok: false, code: "FORBIDDEN" };
  if (!isVisibleAccountStatus(job.employer.user.status)) return { ok: false, code: "FORBIDDEN" };

  const pre = await loadState(client, job);
  if (pre.state.status !== "available") {
    return { ok: false, code: "NOT_AVAILABLE", state: pre.state };
  }

  const recipients = await findApplyReminderRecipients(job.id, client);
  if (recipients.length === 0) {
    return { ok: true, recipientCount: 0, state: pre.state, dispatch: async () => {} };
  }

  // Claim the slot. Re-reading inside the transaction + the unique
  // (jobId, sequence) index is what makes concurrent sends safe.
  let claimed: boolean;
  try {
    claimed = await client.$transaction(async (tx) => {
      const fresh = await loadState(tx, job);
      if (fresh.state.status !== "available") return false;
      await tx.jobApplyReminderSend.create({
        data: {
          jobId: job.id,
          employerId: job.employerId,
          sentById: input.sentById,
          sequence: fresh.maxSequence + 1,
          isFree: true,
          recipientCount: recipients.length,
        },
      });
      return true;
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false, code: "CONFLICT" };
    }
    throw err;
  }
  if (!claimed) {
    return { ok: false, code: "NOT_AVAILABLE", state: await getApplyReminderState(job, client) };
  }

  const anonymous = job.adVisibility === "Anonymous" || job.employer.companyAnonymous;
  const companyLabel = anonymous ? "" : job.employer.companyName ?? "";
  const payload: NotifyPayload = {
    type: "APPLY_REMINDER",
    title: "תזכורת להגשת מועמדות",
    body: `היי, מזכירים לך להגיש מועמדות למשרה "${job.title}"`,
    jobId: job.id,
    data: { jobTitle: job.title, companyLabel },
  };

  // Fan out in small batches; each notify() is best-effort.
  const dispatch = async () => {
    for (let i = 0; i < recipients.length; i += FANOUT_BATCH_SIZE) {
      const batch = recipients.slice(i, i + FANOUT_BATCH_SIZE);
      await Promise.allSettled(batch.map((r) => notify(r.userId, payload, client)));
    }
  };

  return {
    ok: true,
    recipientCount: recipients.length,
    state: await getApplyReminderState(job, client),
    dispatch,
  };
}
