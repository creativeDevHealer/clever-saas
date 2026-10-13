/**
 * Guided product tour ("היכרות קצרה עם Clever") — seen flag.
 *
 * POST /api/product-tour
 *   Records that the signed-in user has been shown the dashboard tour, so it
 *   auto-starts only once per user across devices and browsers. Idempotent:
 *   the first timestamp is kept. Replaying the tour from the Help icon never
 *   calls this, and the flag is never cleared.
 */

import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/product-tour");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    await prisma.user.updateMany({
      where: { id: auth.user.id, productTourSeenAt: null },
      data: { productTourSeenAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
