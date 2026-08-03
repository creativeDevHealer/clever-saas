/**
 * Profile-completion nudge cron.
 *
 * PRD §5 — candidates who finished onboarding but didn't complete their
 * mandatory criteria get a reminder the next day at their local 08:00.
 *
 * Eligibility: candidate user where
 *   - role = CANDIDATE
 *   - onboardingCompleted = true
 *   - 8 mandatory criteria not fully filled
 *   - createdAt 1–2 days ago (so we fire on day +1, not every day)
 *   - we haven't already created a PROFILE_NUDGE for them
 *
 * Runs hourly; we fire only at local 08:00 per user timezone.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cron-auth";
import { isCandidateMandatoryCoreComplete } from "@/lib/job-posting";
import { notify } from "@/lib/notifications";
import { getPlatformSettings } from "@/lib/platform-settings";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/**
 * Local hour the nudge is sent at. Shares the daily-digest hour setting
 * (PRD §10.2) rather than introducing a second "what time do we mail
 * people" knob — two independent hour settings would be a trap.
 */
const DEFAULT_NUDGE_HOUR = 8;

function localHour(now: Date, timezone: string): number {
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "numeric",
      hour12: false,
    });
    const part = fmt.formatToParts(now).find((p) => p.type === "hour");
    if (!part) return -1;
    const value = Number(part.value);
    return value === 24 ? 0 : value;
  } catch {
    return -1;
  }
}

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  // How long after onboarding the reminder fires is admin-configurable
  // (PRD §10.2, "candidate incomplete profile reminder timing"). Defaults
  // to 24h, which is the delay this cron shipped with. The window is one
  // day wide so a candidate is picked up exactly once regardless of when
  // in the day the cron runs.
  const { profileNudgeDelayHours, dailyDigestHour } = await getPlatformSettings();
  const nudgeHour = Number.isInteger(dailyDigestHour) ? dailyDigestHour : DEFAULT_NUDGE_HOUR;
  const delayMs = profileNudgeDelayHours * 60 * 60 * 1000;
  const dayAgoStart = new Date(now.getTime() - delayMs - 24 * 60 * 60 * 1000);
  const dayAgoEnd = new Date(now.getTime() - delayMs);

  const candidates = await prisma.user.findMany({
    where: {
      role: UserRole.CANDIDATE,
      createdAt: { gte: dayAgoStart, lt: dayAgoEnd },
      candidate: { onboardingCompleted: true },
      notifications: { none: { type: "PROFILE_NUDGE" } },
    },
    select: {
      id: true,
      fullName: true,
      timezone: true,
      candidate: {
        select: {
          jobRegion: true,
          agentType: true,
          employmentScope: true,
          languages: true,
          employmentType: true,
          leadTypes: true,
          baseSalaryExpectation: true,
          totalSalaryExpectation: true,
        },
      },
    },
  });

  let dispatched = 0;
  for (const user of candidates) {
    if (localHour(now, user.timezone) !== nudgeHour) continue;
    if (!user.candidate) continue;
    const complete = isCandidateMandatoryCoreComplete({
      jobRegion: user.candidate.jobRegion,
      salesInteractionFormat: user.candidate.agentType,
      employmentScope: user.candidate.employmentScope,
      languagesRequired: user.candidate.languages,
      employmentType: user.candidate.employmentType,
      leadOrigin: user.candidate.leadTypes,
      baseSalary: user.candidate.baseSalaryExpectation,
      averageTotalCompensation: user.candidate.totalSalaryExpectation,
    });
    if (complete) continue;

    await notify(user.id, {
      type: "PROFILE_NUDGE",
      title: "השלימו את הפרופיל שלכם",
      body: "פרופיל מלא מקבל יותר התאמות והזדמנויות.",
    });
    dispatched++;
  }

  return NextResponse.json({ ok: true, dispatched, considered: candidates.length });
}
