/**
 * Custom deals (PRD §6) — admin-defined commercial offers for a single
 * employer, not shown on the public pricing page.
 *
 * GET  → list with employer/status/type filters.
 * POST → create a one-time package (§6.1) or a monthly subscription
 *        (§6.2), and mint the ad-hoc Stripe Price that will bill it.
 *
 * The Stripe Price is created here rather than at purchase time so an
 * admin finds out immediately if Stripe rejects the deal, instead of the
 * employer hitting the error at checkout.
 */

import {
  CustomDealStatus,
  CustomDealType,
  Prisma,
  UserRole,
} from "@prisma/client";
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
import { ilsToAgorot } from "@/lib/billing-packages";
import { buildPageResult, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { createCustomDealPrice } from "@/lib/stripe-discounts";

export const runtime = "nodejs";

function buildDealWhere(searchParams: URLSearchParams): Prisma.CustomDealWhereInput {
  const and: Prisma.CustomDealWhereInput[] = [];

  const status = searchParams.get("status")?.trim();
  if (status && status in CustomDealStatus) {
    and.push({ status: status as CustomDealStatus });
  }

  const type = searchParams.get("type")?.trim();
  if (type && type in CustomDealType) {
    and.push({ type: type as CustomDealType });
  }

  const employerUserId = searchParams.get("employerUserId")?.trim();
  if (employerUserId) and.push({ employer: { userId: employerUserId } });

  const q = searchParams.get("q")?.trim();
  if (q) {
    and.push({
      OR: [
        { employer: { companyName: { contains: q, mode: "insensitive" } } },
        { reason: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  return and.length > 0 ? { AND: and } : {};
}

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/deals");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const { searchParams } = new URL(request.url);

  try {
    const pagination = parsePagination(searchParams, { defaultPageSize: 25, maxPageSize: 100 });
    const rows = await prisma.customDeal.findMany({
      where: buildDealWhere(searchParams),
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
      select: {
        id: true,
        type: true,
        status: true,
        postings: true,
        durationWeeks: true,
        pricePerPostingIls: true,
        priceIls: true,
        autoRenew: true,
        minCommitmentMonths: true,
        cancellationRules: true,
        expiresAt: true,
        reason: true,
        activatedAt: true,
        cancelledAt: true,
        createdAt: true,
        employer: { select: { companyName: true, userId: true } },
        createdBy: { select: { fullName: true, email: true } },
      },
    });

    const page = buildPageResult(rows, pagination);

    return NextResponse.json({
      page: page.page,
      pageSize: page.pageSize,
      hasMore: page.hasMore,
      deals: page.items.map((d) => ({
        id: d.id,
        type: d.type,
        status: d.status,
        postings: d.postings,
        durationWeeks: d.durationWeeks,
        pricePerPostingIls: d.pricePerPostingIls,
        priceIls: d.priceIls,
        autoRenew: d.autoRenew,
        minCommitmentMonths: d.minCommitmentMonths,
        cancellationRules: d.cancellationRules,
        expiresAt: d.expiresAt,
        reason: d.reason,
        activatedAt: d.activatedAt,
        cancelledAt: d.cancelledAt,
        createdAt: d.createdAt,
        employerName: d.employer.companyName,
        employerUserId: d.employer.userId,
        createdByName: d.createdBy.fullName || d.createdBy.email,
      })),
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}

const createSchema = z
  .object({
    employerUserId: z.string().min(1),
    type: z.enum([CustomDealType.ONE_TIME_PACKAGE, CustomDealType.SUBSCRIPTION]),
    /** One-time: postings in the package. Subscription: postings per month. */
    postings: z.number().int().min(1).max(500),
    durationWeeks: z.union([z.literal(2), z.literal(4)]),
    pricePerPostingIls: z.number().int().min(0).max(1_000_000).nullable().optional(),
    /** One-time: total package price. Subscription: monthly price. */
    priceIls: z.number().int().min(1).max(10_000_000),
    expiresAt: z.string().datetime().nullable().optional(),
    minCommitmentMonths: z.number().int().min(0).max(60).nullable().optional(),
    cancellationRules: z.string().trim().max(2000).nullable().optional(),
    autoRenew: z.boolean().optional(),
    reason: z.string().trim().min(1).max(1000),
  })
  .refine(
    // §6.2 subscriptions renew monthly until cancelled, so commitment and
    // cancellation terms only mean anything there.
    (d) =>
      d.type === CustomDealType.SUBSCRIPTION ||
      (d.minCommitmentMonths == null && !d.cancellationRules),
    {
      message: "Commitment and cancellation terms apply to subscriptions only.",
      path: ["minCommitmentMonths"],
    },
  );

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/admin/deals");
  const auth = await requireSession([UserRole.ADMIN]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return adminUnauthorizedResponse();
    return adminForbiddenResponse();
  }

  const body = await parseBody(request, createSchema);
  if (!body.ok) return body.response;
  const data = body.data;

  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: data.employerUserId },
      select: { id: true, companyName: true },
    });
    if (!employer) {
      return NextResponse.json({ error: "Employer profile not found" }, { status: 404 });
    }

    const isSubscription = data.type === CustomDealType.SUBSCRIPTION;

    const deal = await prisma.customDeal.create({
      data: {
        employerId: employer.id,
        type: data.type,
        postings: data.postings,
        durationWeeks: data.durationWeeks,
        pricePerPostingIls: data.pricePerPostingIls ?? null,
        priceIls: data.priceIls,
        autoRenew: isSubscription ? (data.autoRenew ?? true) : false,
        minCommitmentMonths: data.minCommitmentMonths ?? null,
        cancellationRules: data.cancellationRules ?? null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        reason: data.reason,
        createdById: auth.user.id,
      },
      select: { id: true },
    });

    // Mint the Stripe Price now so a misconfigured Stripe surfaces to the
    // admin rather than to the employer at checkout. A failure here leaves
    // the deal recorded but unbillable, which the UI flags — better than
    // losing the negotiated terms entirely.
    let stripePriceId: string | null = null;
    let stripeError: string | null = null;
    try {
      stripePriceId = await createCustomDealPrice(getStripe(), {
        dealId: deal.id,
        employerId: employer.id,
        amountAgorot: ilsToAgorot(data.priceIls),
        recurring: isSubscription,
        productName: isSubscription
          ? `Clever custom plan — ${data.postings} postings/month (${data.durationWeeks}w)`
          : `Clever custom package — ${data.postings} postings (${data.durationWeeks}w)`,
      });
      await prisma.customDeal.update({
        where: { id: deal.id },
        data: { stripePriceId },
      });
    } catch (err) {
      stripeError =
        err instanceof Error ? err.message : "Could not create the Stripe price for this deal.";
      logApiError(context, err, { phase: "custom-deal-stripe-price", dealId: deal.id });
    }

    void logAdminAction({
      adminId: auth.user.id,
      action: "CUSTOM_DEAL_CREATED",
      targetType: "CUSTOM_DEAL",
      targetId: deal.id,
      targetLabel: employer.companyName,
      reason: data.reason,
      afterValue: {
        type: data.type,
        postings: data.postings,
        durationWeeks: data.durationWeeks,
        priceIls: data.priceIls,
        autoRenew: isSubscription ? (data.autoRenew ?? true) : false,
        minCommitmentMonths: data.minCommitmentMonths ?? null,
        expiresAt: data.expiresAt ?? null,
      },
      relatedType: "EMPLOYER",
      relatedId: data.employerUserId,
    });

    return NextResponse.json({ ok: true, id: deal.id, stripePriceId, stripeError }, { status: 201 });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
