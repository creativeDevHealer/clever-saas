/**
 * Employer subscriptions (PRD §7.3) and candidate-database subscriptions
 * (PRD §7.4) in one list.
 *
 * Clever has two distinct recurring products and the PRD treats them as
 * separate sections, but an admin asking "what is this employer paying
 * for" wants both together — so they are unioned into one shape with a
 * `product` discriminator and can be filtered apart.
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
import { agorotToIls } from "@/lib/billing-packages";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type SubscriptionRow = {
  id: string;
  product: "AD_CREDITS" | "CANDIDATE_DATABASE";
  employerName: string | null;
  employerUserId: string;
  planLabel: string;
  monthlyPriceIls: number | null;
  postingsPerMonth: number | null;
  status: "ACTIVE" | "EXPIRED" | "CANCELLED" | "PAYMENT_FAILED";
  startedAt: Date | null;
  renewsAt: Date | null;
  endsAt: Date | null;
  discountPercent: number | null;
  couponCode: string | null;
};

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/billing/subscriptions");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);
  const product = searchParams.get("product")?.trim();
  const statusFilter = searchParams.get("status")?.trim();
  const q = searchParams.get("q")?.trim();

  try {
    const rows: SubscriptionRow[] = [];
    const now = new Date();

    if (product !== "CANDIDATE_DATABASE") {
      const adSubs = await prisma.adSubscription.findMany({
        where: q
          ? { employer: { companyName: { contains: q, mode: "insensitive" } } }
          : undefined,
        orderBy: { createdAt: "desc" },
        take: 200,
        select: {
          id: true,
          packageCode: true,
          adsPerCycle: true,
          adDurationWeeks: true,
          priceAgorot: true,
          active: true,
          nextRenewalAt: true,
          lastFailedAt: true,
          lastChargedAt: true,
          createdAt: true,
          employer: { select: { companyName: true, userId: true } },
        },
      });

      for (const s of adSubs) {
        rows.push({
          id: s.id,
          product: "AD_CREDITS",
          employerName: s.employer.companyName,
          employerUserId: s.employer.userId,
          planLabel: `${s.adsPerCycle} postings/month · ${s.adDurationWeeks}w`,
          monthlyPriceIls: agorotToIls(s.priceAgorot),
          postingsPerMonth: s.adsPerCycle,
          // A failed charge deactivates the plan immediately (there is no
          // grace period), so an inactive plan with a recent failure is
          // reported as PAYMENT_FAILED rather than a plain cancellation.
          status: s.active
            ? "ACTIVE"
            : s.lastFailedAt
              ? "PAYMENT_FAILED"
              : "CANCELLED",
          startedAt: s.createdAt,
          renewsAt: s.active ? s.nextRenewalAt : null,
          endsAt: s.active ? null : (s.lastFailedAt ?? s.lastChargedAt),
          discountPercent: null,
          couponCode: null,
        });
      }
    }

    if (product !== "AD_CREDITS") {
      const dbSubs = await prisma.employerSubscription.findMany({
        where: {
          // Skip the empty placeholder rows created alongside credit
          // grants — a candidate-database subscription only exists once
          // it has been activated or given an expiry.
          OR: [{ active: true }, { expiresAt: { not: null } }],
          ...(q ? { employer: { companyName: { contains: q, mode: "insensitive" } } } : {}),
        },
        orderBy: { updatedAt: "desc" },
        take: 200,
        select: {
          id: true,
          active: true,
          durationWeeks: true,
          expiresAt: true,
          createdAt: true,
          employer: { select: { companyName: true, userId: true } },
        },
      });

      for (const s of dbSubs) {
        const expired = !s.active || (s.expiresAt != null && s.expiresAt <= now);
        rows.push({
          id: s.id,
          product: "CANDIDATE_DATABASE",
          employerName: s.employer.companyName,
          employerUserId: s.employer.userId,
          planLabel: `Candidate database · ${s.durationWeeks}w`,
          monthlyPriceIls: null,
          postingsPerMonth: null,
          status: expired ? "EXPIRED" : "ACTIVE",
          startedAt: s.createdAt,
          renewsAt: s.active ? s.expiresAt : null,
          endsAt: expired ? s.expiresAt : null,
          discountPercent: null,
          couponCode: null,
        });
      }
    }

    const filtered = statusFilter ? rows.filter((r) => r.status === statusFilter) : rows;

    // Attach whatever discount is currently in force for each employer, so
    // §7.3's "coupon or permanent discount applied" column is populated.
    const userIds = [...new Set(filtered.map((r) => r.employerUserId))];
    if (userIds.length > 0) {
      const discounts = await prisma.employerDiscount.findMany({
        where: {
          active: true,
          employer: { userId: { in: userIds } },
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
        select: { discountPercent: true, employer: { select: { userId: true } } },
      });
      const byUser = new Map(discounts.map((d) => [d.employer.userId, d.discountPercent]));
      for (const row of filtered) {
        row.discountPercent = byUser.get(row.employerUserId) ?? null;
      }
    }

    return NextResponse.json({ subscriptions: filtered });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
