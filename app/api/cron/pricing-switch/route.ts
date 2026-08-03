/**
 * Free→paid candidate-DB switch announcement cron (PRD §3.2).
 *
 * Reads the admin-scheduled switch date from PlatformSetting and, two days
 * before it (T-2), fires DB_PRICING_SWITCH to every employer. A latch
 * (`dbPricingSwitchNotifiedAt`) guarantees the announcement goes out once;
 * setting a new date in the admin API clears the latch to re-arm it.
 *
 * Runs daily. Safe to run more than once a day — the latch dedupes.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cron-auth";
import { notifyMany } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const SINGLETON_ID = "singleton";
const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const setting = await prisma.platformSetting.findUnique({
    where: { id: SINGLETON_ID },
  });
  if (!setting?.dbPricingSwitchAt) {
    return NextResponse.json({ ok: true, reason: "no_switch_scheduled" });
  }
  if (setting.dbPricingSwitchNotifiedAt) {
    return NextResponse.json({ ok: true, reason: "already_notified" });
  }

  const now = new Date();
  const switchAt = setting.dbPricingSwitchAt;
  // How far ahead of the switch the broadcast goes out is admin-editable
  // (PRD §10.3, "broadcast rules for announcing the switch"). Defaults to
  // 2 days, the T-2 schedule this cron shipped with.
  const daysBefore = setting.dbSwitchBroadcastDaysBefore ?? 2;
  const fireFrom = new Date(switchAt.getTime() - daysBefore * DAY_MS);

  if (now < fireFrom) {
    return NextResponse.json({ ok: true, reason: "before_broadcast_window", daysBefore });
  }

  // The switch date already passed without an announcement — latch quietly
  // so we don't fire a stale "upcoming switch" message on every run.
  if (now >= switchAt) {
    await prisma.platformSetting.update({
      where: { id: SINGLETON_ID },
      data: { dbPricingSwitchNotifiedAt: now },
    });
    return NextResponse.json({ ok: true, reason: "switch_already_passed" });
  }

  const switchAtLabel = new Intl.DateTimeFormat("he-IL", {
    dateStyle: "long",
  }).format(switchAt);

  const employers = await prisma.user.findMany({
    where: { role: UserRole.EMPLOYER },
    select: { id: true },
  });

  await notifyMany(
    employers.map((employer) => employer.id),
    () => ({
      type: "DB_PRICING_SWITCH",
      title: "מאגר המועמדים עובר למודל בתשלום",
      body: `החל מ־${switchAtLabel} הגישה למאגר המועמדים תדרוש מנוי בתשלום.`,
      data: { switchAtLabel },
    }),
  );

  // Latch so the announcement fires exactly once for this date.
  await prisma.platformSetting.update({
    where: { id: SINGLETON_ID },
    data: { dbPricingSwitchNotifiedAt: now },
  });

  return NextResponse.json({ ok: true, notified: employers.length, switchAtLabel });
}
