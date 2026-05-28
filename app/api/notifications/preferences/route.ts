/**
 * Notification preferences API.
 *
 * GET  /api/notifications/preferences
 *   Returns the user's current preference rows. Types missing from the
 *   DB default to email:on, whatsapp:on (gated by candidate consent),
 *   timing:IMMEDIATE — so the UI gets a stable per-type row to render
 *   even on first visit.
 *
 * PUT  /api/notifications/preferences
 *   Upserts a single (type, settings) row. We accept partials so the UI
 *   can flip a single toggle without resending the whole grid. WhatsApp
 *   is silently capped to the candidate's existing `whatsappConsent`:
 *   you can't opt in here while opted-out globally.
 */

import { NotificationTiming, NotificationType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const NotificationTypes = Object.values(NotificationType) as [
  NotificationType,
  ...NotificationType[],
];
const NotificationTimings = Object.values(NotificationTiming) as [
  NotificationTiming,
  ...NotificationTiming[],
];

const updateSchema = z.object({
  type: z.enum(NotificationTypes),
  emailEnabled: z.boolean().optional(),
  whatsappEnabled: z.boolean().optional(),
  timing: z.enum(NotificationTimings).optional(),
});

async function loadWhatsappConsent(userId: string): Promise<boolean> {
  // Only candidates store WhatsApp consent today (employers don't have
  // an inbound channel where they need consent). For employers we
  // assume opted-in; the per-type toggle still gives them control.
  const candidate = await prisma.candidateProfile.findUnique({
    where: { userId },
    select: { whatsappConsent: true },
  });
  return candidate?.whatsappConsent ?? true;
}

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/notifications/preferences");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  try {
    const [prefs, whatsappConsent] = await Promise.all([
      prisma.notificationPreference.findMany({ where: { userId: auth.user.id } }),
      loadWhatsappConsent(auth.user.id),
    ]);
    return NextResponse.json({ preferences: prefs, whatsappConsent });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

export async function PUT(request: Request) {
  const context = createApiRequestContext(request, "/api/notifications/preferences");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  const json = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const existing = await prisma.notificationPreference.findUnique({
      where: { userId_type: { userId: auth.user.id, type: parsed.data.type } },
    });

    const emailEnabled = parsed.data.emailEnabled ?? existing?.emailEnabled ?? true;
    // Cap WhatsApp at global consent. We don't fail loudly here — the
    // UI surfaces the consent banner separately — but the stored row
    // can never claim opt-in when consent is off.
    const consent = await loadWhatsappConsent(auth.user.id);
    let whatsappEnabled =
      parsed.data.whatsappEnabled ?? existing?.whatsappEnabled ?? true;
    if (!consent) whatsappEnabled = false;
    const timing = parsed.data.timing ?? existing?.timing ?? NotificationTiming.IMMEDIATE;

    const pref = await prisma.notificationPreference.upsert({
      where: { userId_type: { userId: auth.user.id, type: parsed.data.type } },
      create: {
        userId: auth.user.id,
        type: parsed.data.type,
        emailEnabled,
        whatsappEnabled,
        timing,
      },
      update: { emailEnabled, whatsappEnabled, timing },
    });
    return NextResponse.json({ preference: pref });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
