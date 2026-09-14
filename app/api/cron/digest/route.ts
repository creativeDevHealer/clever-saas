/**
 * Daily-digest cron.
 *
 * PRD §1: candidates and employers can opt in to receive their
 * MATCH_UPDATE notifications batched once a day at their local 08:00
 * instead of one email per match. This route is scheduled hourly by
 * Vercel cron (cheap — most hours have nothing to do) and only sends
 * to users whose local time is currently 08:00.
 *
 * Per-run pipeline:
 *   1. List all NotificationPreference rows where type=MATCH_UPDATE
 *      and timing=DAILY_DIGEST.
 *   2. For each preference, derive the user's current local hour from
 *      `User.timezone`. Skip if not 08:00.
 *   3. Fetch un-digested MATCH_UPDATE notifications for that user.
 *      Group them into a single email + mark `digestedAt = now()`.
 *
 * Idempotency: `digestedAt` is the latch. A row is rolled into at most
 * one digest. If the cron runs twice in the same hour it'll see the
 * rows already digested and skip them.
 */

import { NextResponse } from "next/server";

import { visibleAccountWhere } from "@/lib/account-visibility";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { appUrl, buildMatchDigestEmail, sendMail } from "@/lib/mail";
import { getPlatformSettings } from "@/lib/platform-settings";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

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
    // Some platforms return "24" for midnight; normalise to 0.
    return value === 24 ? 0 : value;
  } catch {
    return -1;
  }
}

// Digest hour precedence: the admin setting (PRD §10.2) wins, then the
// NOTIFICATION_DIGEST_HOUR env override that predates it, then 08:00
// local. The env var is kept so existing deployments don't change
// behaviour the moment they upgrade.
function getEnvDigestHour(): number | null {
  const raw = process.env.NOTIFICATION_DIGEST_HOUR;
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 23) return null;
  return parsed;
}

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const settings = await getPlatformSettings();
  const DIGEST_HOUR = getEnvDigestHour() ?? settings.dailyDigestHour;

  const prefs = await prisma.notificationPreference.findMany({
    // Suspended / banned / deleted accounts get no digest.
    where: { type: "MATCH_UPDATE", timing: "DAILY_DIGEST", user: visibleAccountWhere },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          timezone: true,
          role: true,
        },
      },
    },
  });

  let dispatched = 0;
  let skippedHour = 0;

  for (const pref of prefs) {
    if (!pref.user.email) continue;
    if (!pref.emailEnabled) continue;
    if (localHour(now, pref.user.timezone) !== DIGEST_HOUR) {
      skippedHour++;
      continue;
    }

    const pending = await prisma.notification.findMany({
      where: {
        userId: pref.userId,
        type: "MATCH_UPDATE",
        digestedAt: null,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    if (pending.length === 0) continue;

    const items = pending.map((n) => ({
      title: n.title,
      subtitle: n.body,
      href: n.jobId
        ? appUrl(
            pref.user.role === "CANDIDATE"
              ? `/dashboard/candidate/jobs?openJob=${encodeURIComponent(n.jobId)}`
              : `/dashboard/employer?openJob=${encodeURIComponent(n.jobId)}`,
          )
        : appUrl(
            pref.user.role === "CANDIDATE"
              ? "/dashboard/candidate/jobs"
              : "/dashboard/employer",
          ),
    }));

    const message = buildMatchDigestEmail({
      fullName: pref.user.fullName,
      role: pref.user.role === "EMPLOYER" ? "EMPLOYER" : "CANDIDATE",
      items,
      homeUrl: appUrl(
        pref.user.role === "CANDIDATE"
          ? "/dashboard/candidate/jobs"
          : "/dashboard/employer",
      ),
    });

    const result = await sendMail({
      to: { email: pref.user.email, name: pref.user.fullName ?? null },
      subject: message.subject,
      html: message.html,
      text: message.text,
    });

    // Latch the rows regardless of email send result — if the send
    // failed we don't want to keep retrying every hour and eventually
    // pile dozens of items into one email.
    await prisma.notification.updateMany({
      where: { id: { in: pending.map((n) => n.id) } },
      data: { digestedAt: now },
    });
    if (result.sent) dispatched++;
  }

  return NextResponse.json({
    ok: true,
    dispatched,
    candidatePrefs: prefs.length,
    skippedHour,
  });
}
