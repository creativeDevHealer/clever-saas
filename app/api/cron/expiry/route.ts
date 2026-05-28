/**
 * Expiry-warning cron.
 *
 * PRD §3.1 & §3.3 — employers get T-3 and T-1 day warnings about:
 *   - their own job postings approaching `expiresAt`
 *   - their paid candidate-DB subscription approaching its end date
 *
 * Runs once a day. We pick rows whose `expiresAt` (or sub-`expiresAt`)
 * sits within the [T-3.5, T-2.5) and [T-1.5, T-0.5) day windows so each
 * row fires exactly one notification at the T-3 and T-1 marks regardless
 * of run jitter.
 */

import { JobStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cron-auth";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function windowAround(now: Date, days: number): { start: Date; end: Date } {
  const center = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  return {
    start: new Date(center.getTime() - 12 * 60 * 60 * 1000),
    end: new Date(center.getTime() + 12 * 60 * 60 * 1000),
  };
}

async function fanOutJobsForWindow(now: Date, days: number) {
  const { start, end } = windowAround(now, days);
  const jobs = await prisma.jobPosting.findMany({
    where: {
      status: JobStatus.LIVE,
      expiresAt: { gte: start, lt: end },
    },
    select: {
      id: true,
      title: true,
      employer: { select: { userId: true } },
    },
  });
  await Promise.allSettled(
    jobs.map((job) =>
      notify(job.employer.userId, {
        type: "JOB_EXPIRING",
        title: `המשרה "${job.title}" עומדת לפוג`,
        body:
          days === 1
            ? `המשרה תפוג מחר. שיקלו חידוש כדי להמשיך לקבל מועמדים.`
            : `המשרה תפוג בעוד ${days} ימים. שיקלו חידוש כדי להמשיך לקבל מועמדים.`,
        jobId: job.id,
        data: { jobTitle: job.title, daysRemaining: days },
      }),
    ),
  );
  return jobs.length;
}

async function fanOutSubscriptionsForWindow(now: Date, days: number) {
  const { start, end } = windowAround(now, days);
  // EmployerSubscription is the candidate-database access plan.
  const subs = await prisma.employerSubscription.findMany({
    where: {
      active: true,
      expiresAt: { gte: start, lt: end },
    },
    select: {
      employerId: true,
      expiresAt: true,
      employer: { select: { userId: true } },
    },
  });
  await Promise.allSettled(
    subs.map((sub) => {
      if (!sub.expiresAt) return Promise.resolve();
      const label = new Intl.DateTimeFormat("he-IL", {
        dateStyle: "medium",
      }).format(sub.expiresAt);
      return notify(sub.employer.userId, {
        type: "SUBSCRIPTION_EXPIRING",
        title: "המנוי שלך למאגר המועמדים עומד להסתיים",
        body: `המנוי יסתיים בעוד ${days} ימים (${label}).`,
        data: { daysRemaining: days, expiresAtLabel: label },
      });
    }),
  );
  return subs.length;
}

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const [j3, j1, s3, s1] = await Promise.all([
    fanOutJobsForWindow(now, 3),
    fanOutJobsForWindow(now, 1),
    fanOutSubscriptionsForWindow(now, 3),
    fanOutSubscriptionsForWindow(now, 1),
  ]);
  return NextResponse.json({ ok: true, jobsT3: j3, jobsT1: j1, subsT3: s3, subsT1: s1 });
}
