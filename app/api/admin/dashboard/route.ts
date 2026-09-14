/**
 * Admin dashboard payload: KPI tiles (PRD §1.1) and the smart marketplace
 * lists (PRD §2) in one request.
 *
 * They ship together because the dashboard renders them together and the
 * Supabase pooler prefers one sequential request over two concurrent ones.
 * Pass ?section=kpis or ?section=lists to fetch just half — used by the
 * page's refresh control so a slow list query can't hold up the tiles.
 */

import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { getAdminKpis } from "@/lib/admin-metrics";
import { getSmartLists } from "@/lib/admin-smart-lists";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/dashboard");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const section = new URL(request.url).searchParams.get("section");

  try {
    if (section === "kpis") {
      return NextResponse.json({ kpis: await getAdminKpis() });
    }
    if (section === "lists") {
      return NextResponse.json({ lists: await getSmartLists() });
    }

    const kpis = await getAdminKpis();
    const lists = await getSmartLists();
    return NextResponse.json({ kpis, lists });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
