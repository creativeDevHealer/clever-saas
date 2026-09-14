/**
 * System settings (PRD §10.1–§10.3).
 *
 * GET → current values.
 * PUT → save. Partial updates are supported, so the page can save one
 *       section without echoing back the others.
 *
 * The candidate-database switch date already had its own endpoint
 * (/api/admin/settings/pricing-switch) which fires the announcement
 * latch; that stays authoritative for the date itself, and this endpoint
 * exposes the surrounding options.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { diffRecords, logAdminAction } from "@/lib/admin-audit";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import {
  PLATFORM_SETTING_DEFAULTS,
  getPlatformSettings,
  invalidatePlatformSettings,
} from "@/lib/platform-settings";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/settings");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  try {
    return NextResponse.json({
      settings: await getPlatformSettings(),
      defaults: PLATFORM_SETTING_DEFAULTS,
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

const putSchema = z
  .object({
    // §10.1 matching
    matchDisplayThreshold: z.number().int().min(0).max(100).nullable().optional(),
    highMatchAlertThreshold: z.number().int().min(0).max(100).optional(),
    salaryTolerancePercent: z.number().int().min(0).max(100).optional(),
    // §10.2 notifications
    dailyDigestHour: z.number().int().min(0).max(23).optional(),
    jobExpiryAlertDays: z.array(z.number().int().min(0).max(60)).max(5).optional(),
    matchingNotificationThreshold: z.number().int().min(0).max(100).optional(),
    profileNudgeDelayHours: z.number().int().min(1).max(720).optional(),
    // §10.3 candidate database
    candidateDbPaid: z.boolean().optional(),
    dbSwitchBroadcastDaysBefore: z.number().int().min(0).max(60).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "No changes provided" });

export async function PUT(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/settings");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const body = await parseBody(request, putSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const before = await getPlatformSettings();

    // Sort and de-duplicate the expiry schedule so "3, 1, 3" saved from
    // the UI becomes a clean descending schedule.
    const normalized = {
      ...data,
      ...(data.jobExpiryAlertDays
        ? {
            jobExpiryAlertDays: [...new Set(data.jobExpiryAlertDays)].sort((a, b) => b - a),
          }
        : {}),
    };

    await prisma.platformSetting.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", ...normalized },
      update: normalized,
    });

    // Drop the cache so the change is visible to matching and the crons
    // immediately rather than after the TTL.
    invalidatePlatformSettings();

    const changes = diffRecords(
      before as unknown as Record<string, unknown>,
      normalized as Record<string, unknown>,
    );
    if (changes) {
      void logAdminAction({
        adminId: auth.user.id,
        action: "SETTINGS_UPDATED",
        targetType: "SETTING",
        targetId: "singleton",
        targetLabel: "Platform settings",
        beforeValue: changes.before,
        afterValue: changes.after,
      });
    }

    return NextResponse.json({ ok: true, settings: await getPlatformSettings() });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
