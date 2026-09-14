/**
 * Classify and close support conversations (PRD §9.2, §9.3).
 *
 * PATCH { tag?, closed? } — either or both. Tagging is not an auditable
 * financial action, so no reason is required; closing is reversible and
 * a user reply reopens the thread automatically (see the message route).
 */

import { SupportTag, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z
  .object({
    tag: z
      .enum([
        SupportTag.BILLING,
        SupportTag.MATCHING,
        SupportTag.BUG,
        SupportTag.ONBOARDING,
        SupportTag.OTHER,
      ])
      .nullable()
      .optional(),
    closed: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "No changes provided" });

export async function PATCH(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/support/threads/[id]/tag");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, patchSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const thread = await prisma.supportThread.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!thread) return NextResponse.json({ error: "Thread not found" }, { status: 404 });

    const updated = await prisma.supportThread.update({
      where: { id },
      data: {
        ...(data.tag !== undefined ? { tag: data.tag } : {}),
        ...(data.closed !== undefined ? { closedAt: data.closed ? new Date() : null } : {}),
      },
      select: { tag: true, closedAt: true },
    });

    return NextResponse.json({ ok: true, tag: updated.tag, closedAt: updated.closedAt });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
