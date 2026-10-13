/**
 * Apply-reminder nudge cron.
 *
 * A job that has been LIVE for 48h without its employer ever sending an
 * apply reminder ("שגרו תזכורת להגשת מועמדות") triggers a one-time
 * notification to the employer recommending the feature (in-app + email,
 * + WhatsApp when opted in — channels resolved by notify()).
 *
 * Runs hourly. Each job is claimed by stamping `applyReminderNudgedAt`
 * with a conditional updateMany before notifying, so overlapping runs or
 * retries can never nudge the same job twice.
 *
 * Copy is PROVISIONAL — the client will supply final wording.
 */

import { JobStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { visibleEmployerJobWhere } from "@/lib/account-visibility";
import { APPLY_REMINDER_NUDGE_AFTER_HOURS } from "@/lib/apply-reminder-rules";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/** Safety cap per run; anything left over is picked up next hour. */
const MAX_JOBS_PER_RUN = 200;

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - APPLY_REMINDER_NUDGE_AFTER_HOURS * 60 * 60 * 1000);

  const jobs = await prisma.jobPosting.findMany({
    where: {
      status: JobStatus.LIVE,
      publishedAt: { lte: cutoff },
      applyReminderNudgedAt: null,
      applyReminderSends: { none: {} },
      ...visibleEmployerJobWhere,
    },
    select: { id: true, title: true, employer: { select: { userId: true } } },
    orderBy: { publishedAt: "asc" },
    take: MAX_JOBS_PER_RUN,
  });

  let nudged = 0;
  for (const job of jobs) {
    // Claim first — only the run that flips null → now sends.
    const claim = await prisma.jobPosting.updateMany({
      where: { id: job.id, applyReminderNudgedAt: null },
      data: { applyReminderNudgedAt: now },
    });
    if (claim.count !== 1) continue;

    try {
      await notify(job.employer.userId, {
        type: "APPLY_REMINDER_NUDGE",
        title: "זה הזמן לשגר תזכורת להגשת מועמדות",
        body: `המודעה שלך '${job.title}' באוויר כבר יומיים — שגרו תזכורת להגשת מועמדות למועמדים המתאימים`,
        jobId: job.id,
        data: { jobTitle: job.title },
      });
      nudged += 1;
    } catch (err) {
      console.error("[cron/apply-reminder-nudge] notify failed", job.id, err);
    }
  }

  return NextResponse.json({ ok: true, candidates: jobs.length, nudged });
}
