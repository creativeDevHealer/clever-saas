import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { agorotToIls } from "@/lib/billing-packages";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/**
 * Returns the employer's current billing snapshot: credit/subscription
 * state, purchase history (completed orders), and the billing details
 * the UI shows in its editable form.
 */
export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/employer/billing");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) return jsonError(context, 404, "Employer profile missing");

  try {
    const employerId = auth.user.employer.id;
    const [employer, orders] = await Promise.all([
      prisma.employerProfile.findUnique({
        where: { id: employerId },
        select: {
          companyName: true,
          businessIdType: true,
          businessIdValue: true,
          billingEmail: true,
          billingAddress: true,
          contactName: true,
          subscription: {
            select: {
              active: true,
              planType: true,
              tokensRemaining: true,
              durationWeeks: true,
              expiresAt: true,
              postsTwoWeekOneTime: true,
              postsTwoWeekMonthly: true,
              postsFourWeekOneTime: true,
              postsFourWeekMonthly: true,
            } as any,
          },
        },
      }),
      (prisma as any).paymentOrder.findMany({
        where: { employerId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          orderType: true,
          packageCode: true,
          amountAgorot: true,
          currency: true,
          status: true,
          createdAt: true,
          completedAt: true,
          invoice: {
            select: { number: true, downloadUrl: true },
          },
        },
      }),
    ]);

    if (!employer) return jsonError(context, 404, "Employer not found");

    return NextResponse.json({
      subscription: employer.subscription,
      billingDetails: {
        companyName: employer.companyName ?? "",
        businessIdType: employer.businessIdType ?? "",
        businessIdValue: employer.businessIdValue ?? "",
        billingEmail: employer.billingEmail ?? "",
        billingAddress: employer.billingAddress ?? "",
        contactName: employer.contactName ?? "",
      },
      orders: (orders as Array<{
        id: string;
        orderType: "CREDITS" | "SUBSCRIPTION";
        packageCode: string;
        amountAgorot: number;
        currency: string;
        status: string;
        createdAt: Date;
        completedAt: Date | null;
        invoice: { number: string | null; downloadUrl: string | null } | null;
      }>).map((o) => ({
        id: o.id,
        orderType: o.orderType,
        packageCode: o.packageCode,
        amountIls: agorotToIls(o.amountAgorot),
        currency: o.currency,
        status: o.status,
        createdAt: o.createdAt.toISOString(),
        completedAt: o.completedAt?.toISOString() ?? null,
        invoiceNumber: o.invoice?.number ?? null,
        invoiceUrl: o.invoice?.downloadUrl ?? null,
      })),
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
