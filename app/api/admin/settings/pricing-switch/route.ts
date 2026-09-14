/**
 * Admin-managed schedule for the platform-wide free→paid candidate-DB
 * switch (PRD §3.2). The cron at /api/cron/pricing-switch reads this and
 * fires DB_PRICING_SWITCH to all employers two days before the date.
 *
 * GET  → current switch date + whether the T-2 announcement has fired.
 * PUT  → set/clear the date. Setting a (new) date resets the notified
 *        latch so the announcement re-arms for the new date.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const SINGLETON_ID = "singleton";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/settings/pricing-switch");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }
  try {
    const setting = await prisma.platformSetting.findUnique({
      where: { id: SINGLETON_ID },
    });
    return NextResponse.json({
      dbPricingSwitchAt: setting?.dbPricingSwitchAt ?? null,
      dbPricingSwitchNotifiedAt: setting?.dbPricingSwitchNotifiedAt ?? null,
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

const updateSchema = z.object({
  // ISO 8601 datetime, or null to clear the schedule.
  switchAt: z.string().datetime().nullable(),
});

export async function PUT(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/settings/pricing-switch");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const json = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const switchAt = parsed.data.switchAt ? new Date(parsed.data.switchAt) : null;

  try {
    const setting = await prisma.platformSetting.upsert({
      where: { id: SINGLETON_ID },
      // Setting/changing the date re-arms the announcement.
      create: {
        id: SINGLETON_ID,
        dbPricingSwitchAt: switchAt,
        dbPricingSwitchNotifiedAt: null,
      },
      update: {
        dbPricingSwitchAt: switchAt,
        dbPricingSwitchNotifiedAt: null,
      },
    });
    return NextResponse.json({
      dbPricingSwitchAt: setting.dbPricingSwitchAt,
      dbPricingSwitchNotifiedAt: setting.dbPricingSwitchNotifiedAt,
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
