/**
 * Enter and leave view-as-user mode (PRD §12).
 *
 * POST   { userId, reason } → start a session, set the cookie.
 * DELETE                    → end the session, clear the cookie.
 *
 * DELETE is the single mutating request permitted while impersonating
 * (see proxy.ts) — otherwise entering view-as mode would be a trap with
 * no way out.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import {
  IMPERSONATION_COOKIE,
  endImpersonation,
  startImpersonation,
} from "@/lib/impersonation";

export const runtime = "nodejs";

const bodySchema = z.object({
  userId: z.string().min(1),
  reason: z.string().trim().min(1).max(1000),
});

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/impersonate");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  // Refuse to start a session from inside one — the "admin" here would
  // already be a resolved target user, and nesting would make the audit
  // trail meaningless.
  if (auth.impersonation) {
    return NextResponse.json(
      { error: "Already viewing as a user. Exit first." },
      { status: 400 },
    );
  }

  const body = await parseBody(request, bodySchema);
  if (!body.ok) return body.response;

  try {
    const result = await startImpersonation({
      adminId: auth.user.id,
      targetUserId: body.data.userId,
      reason: body.data.reason,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.code });
    }

    const store = await cookies();
    store.set(IMPERSONATION_COOKIE, result.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60,
    });

    return NextResponse.json({ ok: true, targetName: result.targetName });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

export async function DELETE(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/impersonate");

  try {
    const store = await cookies();
    const token = store.get(IMPERSONATION_COOKIE)?.value;

    // The cookie is cleared regardless of what the lookup finds, so a
    // stale or unrecognised token can never strand someone in view-as mode.
    store.delete(IMPERSONATION_COOKIE);

    if (token) await endImpersonation(token);

    return NextResponse.json({ ok: true });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
