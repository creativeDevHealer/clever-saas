/**
 * Job posting balance per employer (PRD §7.2): purchased, consumed and
 * remaining, split by posting duration.
 *
 * "Consumed" is derived from published jobs rather than stored, because
 * nothing in the schema tracks credit spend as its own event — the publish
 * flow simply decrements a bucket. Counting an employer's non-draft jobs
 * of each duration is the honest reconstruction of that.
 */

import { JobStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  adminForbiddenResponse,
  requireSession,
  adminUnauthorizedResponse,
} from "@/lib/auth";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/** Statuses that mean a credit was actually spent on this job. */
const CONSUMED_STATUSES = [JobStatus.LIVE, JobStatus.CLOSED, JobStatus.EXPIRED];

type BalanceRow = {
  employerUserId: string;
  companyName: string | null;
  twoWeekOneTime: number;
  twoWeekMonthly: number;
  fourWeekOneTime: number;
  fourWeekMonthly: number;
  remaining: number;
  consumedTwoWeek: number;
  consumedFourWeek: number;
  grantedFree: number;
  dbSubscriptionActive: boolean;
  dbSubscriptionExpiresAt: Date | null;
};

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/billing/balances");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const onlyWithCredits = searchParams.get("withCredits") === "yes";

  try {
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });

    const rows = await prisma.employerProfile.findMany({
      where: {
        ...(q ? { companyName: { contains: q, mode: "insensitive" } } : {}),
        ...(onlyWithCredits ? { subscription: { tokensRemaining: { gt: 0 } } } : {}),
      },
      orderBy: { companyName: "asc" },
      skip: pagination.skip,
      take: pagination.take,
      select: {
        id: true,
        userId: true,
        companyName: true,
        subscription: {
          select: {
            active: true,
            expiresAt: true,
            tokensRemaining: true,
            postsTwoWeekOneTime: true,
            postsTwoWeekMonthly: true,
            postsFourWeekOneTime: true,
            postsFourWeekMonthly: true,
          },
        },
      },
    });

    const page = buildPageResult(rows, pagination);
    const employerIds = page.items.map((e) => e.id);

    // Two grouped queries rather than a per-employer count each — same
    // sequential-not-parallel reasoning as the rest of the admin reads.
    const consumed = employerIds.length
      ? await prisma.jobPosting.groupBy({
          by: ["employerId", "adDuration"],
          where: { employerId: { in: employerIds }, status: { in: CONSUMED_STATUSES } },
          _count: { _all: true },
        })
      : [];

    const granted = employerIds.length
      ? await prisma.freePostingGrant.groupBy({
          by: ["employerId"],
          where: { employerId: { in: employerIds } },
          _sum: { quantity: true },
        })
      : [];

    const consumedByEmployer = new Map<string, { two: number; four: number }>();
    for (const row of consumed) {
      const entry = consumedByEmployer.get(row.employerId) ?? { two: 0, four: 0 };
      if (row.adDuration === 2) entry.two += row._count._all;
      else if (row.adDuration === 4) entry.four += row._count._all;
      consumedByEmployer.set(row.employerId, entry);
    }
    const grantedByEmployer = new Map(granted.map((g) => [g.employerId, g._sum.quantity ?? 0]));

    const balances: BalanceRow[] = page.items.map((e) => {
      const sub = e.subscription;
      const spent = consumedByEmployer.get(e.id) ?? { two: 0, four: 0 };
      return {
        employerUserId: e.userId,
        companyName: e.companyName,
        twoWeekOneTime: sub?.postsTwoWeekOneTime ?? 0,
        twoWeekMonthly: sub?.postsTwoWeekMonthly ?? 0,
        fourWeekOneTime: sub?.postsFourWeekOneTime ?? 0,
        fourWeekMonthly: sub?.postsFourWeekMonthly ?? 0,
        remaining: sub?.tokensRemaining ?? 0,
        consumedTwoWeek: spent.two,
        consumedFourWeek: spent.four,
        grantedFree: grantedByEmployer.get(e.id) ?? 0,
        dbSubscriptionActive: sub?.active ?? false,
        dbSubscriptionExpiresAt: sub?.expiresAt ?? null,
      };
    });

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      balances,
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
