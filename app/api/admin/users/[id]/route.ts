/**
 * Delete a candidate or employer account from the admin panel.
 *
 * DELETE { reason } → anonymise the account in place. See
 * lib/account-deletion.ts for exactly what is erased and what is kept;
 * financial and audit records survive, the person does not.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteUserAccount } from "@/lib/account-deletion";
import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  adminUnauthorizedResponse,
  requireSession,
} from "@/lib/auth";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  reason: z.string().trim().min(1).max(1000),
});

export async function DELETE(request: Request, { params }: Params) {
  const context = createApiRequestContext(request, "/api/admin/users/[id]");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { id } = await params;
  const body = await parseBody(request, bodySchema);
  if (!body.ok) return body.response;

  try {
    const result = await deleteUserAccount({
      adminId: auth.user.id,
      targetUserId: id,
      reason: body.data.reason,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.code });
    }
    return NextResponse.json({ ok: true, warnings: result.warnings });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
