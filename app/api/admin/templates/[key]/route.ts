/**
 * Save or clear a template override (PRD §10.4).
 *
 * PUT    → upsert the override for this (key, channel).
 * DELETE → remove it, so the context falls back to the built-in copy in
 *          lib/mail.ts. That is the "undo" for a bad edit.
 *
 * The channel travels as a query param rather than in the path because a
 * template key exists once per channel and the pair is the real identity.
 */

import { TemplateChannel, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { logAdminAction } from "@/lib/admin-audit";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { findTemplateDefinition, findUnknownVariables } from "@/lib/notification-templates";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = { params: Promise<{ key: string }> };

function readChannel(request: Request): TemplateChannel | null {
  const raw = new URL(request.url).searchParams.get("channel");
  return raw && raw in TemplateChannel ? (raw as TemplateChannel) : null;
}

const putSchema = z.object({
  subject: z.string().trim().max(300).nullable().optional(),
  body: z.string().trim().min(1).max(20_000),
  enabled: z.boolean().optional(),
});

export async function PUT(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/templates/[key]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { key } = await params;
  const channel = readChannel(request);
  if (!channel) return NextResponse.json({ error: "Unknown channel" }, { status: 400 });

  const definition = findTemplateDefinition(key, channel);
  if (!definition) return NextResponse.json({ error: "Unknown template" }, { status: 404 });
  if (definition.readOnly) {
    return NextResponse.json(
      { error: "WhatsApp templates are approved by Meta and cannot be edited here." },
      { status: 400 },
    );
  }

  const parsed = await parseBody(request, putSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  // A placeholder the sender will never populate renders as an empty gap
  // in a real email, so it is rejected rather than silently accepted.
  const unknown = findUnknownVariables(data.body, definition);
  if (unknown.length > 0) {
    return NextResponse.json(
      {
        error: `Unknown placeholder${unknown.length > 1 ? "s" : ""}: ${unknown
          .map((v) => `{{${v}}}`)
          .join(", ")}`,
      },
      { status: 400 },
    );
  }

  try {
    const before = await prisma.notificationTemplate.findUnique({
      where: { key_channel: { key, channel } },
      select: { subject: true, body: true, enabled: true },
    });

    await prisma.notificationTemplate.upsert({
      where: { key_channel: { key, channel } },
      create: {
        key,
        channel,
        subject: data.subject ?? null,
        body: data.body,
        enabled: data.enabled ?? true,
        updatedById: auth.user.id,
      },
      update: {
        subject: data.subject ?? null,
        body: data.body,
        ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
        updatedById: auth.user.id,
      },
    });

    void logAdminAction({
      adminId: auth.user.id,
      action: "TEMPLATE_UPDATED",
      targetType: "TEMPLATE",
      targetId: `${key}::${channel}`,
      targetLabel: definition.label,
      beforeValue: before ? { ...before } : { customised: false },
      afterValue: {
        subject: data.subject ?? null,
        body: data.body,
        enabled: data.enabled ?? true,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/templates/[key]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { key } = await params;
  const channel = readChannel(request);
  if (!channel) return NextResponse.json({ error: "Unknown channel" }, { status: 400 });

  const definition = findTemplateDefinition(key, channel);
  if (!definition) return NextResponse.json({ error: "Unknown template" }, { status: 404 });

  try {
    const before = await prisma.notificationTemplate.findUnique({
      where: { key_channel: { key, channel } },
      select: { subject: true, body: true, enabled: true },
    });
    if (!before) return NextResponse.json({ ok: true });

    await prisma.notificationTemplate.delete({
      where: { key_channel: { key, channel } },
    });

    void logAdminAction({
      adminId: auth.user.id,
      action: "TEMPLATE_UPDATED",
      targetType: "TEMPLATE",
      targetId: `${key}::${channel}`,
      targetLabel: definition.label,
      reason: "Reverted to the built-in template",
      beforeValue: { ...before },
      afterValue: { customised: false },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
