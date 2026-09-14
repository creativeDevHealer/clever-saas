/**
 * Notification templates (PRD §10.4).
 *
 * GET → the registry of every template context, each annotated with its
 *       override if one exists. This is a fixed, small list, so it is
 *       returned whole rather than paginated.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { TEMPLATE_REGISTRY } from "@/lib/notification-templates";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/templates");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  try {
    const overrides = await prisma.notificationTemplate.findMany({
      select: {
        key: true,
        channel: true,
        subject: true,
        body: true,
        enabled: true,
        updatedAt: true,
        updatedBy: { select: { fullName: true, email: true } },
      },
    });

    const byKey = new Map(overrides.map((o) => [`${o.key}::${o.channel}`, o]));

    return NextResponse.json({
      templates: TEMPLATE_REGISTRY.map((definition) => {
        const override = byKey.get(`${definition.key}::${definition.channel}`);
        return {
          key: definition.key,
          channel: definition.channel,
          label: definition.label,
          context: definition.context,
          variables: definition.variables,
          readOnly: definition.readOnly ?? false,
          // `customised: false` means this context is still sending the
          // built-in copy from lib/mail.ts.
          customised: Boolean(override),
          enabled: override?.enabled ?? true,
          subject: override?.subject ?? null,
          body: override?.body ?? null,
          updatedAt: override?.updatedAt ?? null,
          updatedByName:
            override?.updatedBy?.fullName ?? override?.updatedBy?.email ?? null,
        };
      }),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
