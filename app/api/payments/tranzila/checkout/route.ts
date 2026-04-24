import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  findCreditPackage,
  findSubscriptionPackage,
  ilsToAgorot,
} from "@/lib/billing-packages";
import { appUrl } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { buildTranzilaCheckoutUrl } from "@/lib/tranzila";

export const runtime = "nodejs";

const bodySchema = z.object({
  orderType: z.enum(["CREDITS", "SUBSCRIPTION"]),
  packageCode: z.string().min(1),
});

/**
 * Employer clicks Buy → we persist a PENDING `PaymentOrder`, then return
 * the Tranzila redirect URL. The browser navigates there client-side.
 *
 * We do NOT activate credits/subscription here — that happens in the
 * webhook after Tranzila confirms the transaction, to prevent race
 * conditions and abandoned-checkout false positives.
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/payments/tranzila/checkout");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) return jsonError(context, 404, "Employer profile missing");

  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const { orderType, packageCode } = parsed.data;

  const pkg =
    orderType === "CREDITS"
      ? findCreditPackage(packageCode)
      : findSubscriptionPackage(packageCode);
  if (!pkg) return jsonError(context, 400, "Unknown package");

  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { id: auth.user.employer.id },
      select: { id: true, contactName: true, billingEmail: true, companyName: true },
    });
    if (!employer) return jsonError(context, 404, "Employer not found");

    const order = await (prisma as any).paymentOrder.create({
      data: {
        employerId: employer.id,
        userId: auth.user.id,
        orderType,
        packageCode,
        amountAgorot: ilsToAgorot(pkg.priceIls),
        currency: "ILS",
        status: "PENDING",
        provider: "TRANZILA",
      },
      select: { id: true },
    });

    const redirectUrl = buildTranzilaCheckoutUrl({
      orderId: order.id,
      sumIls: pkg.priceIls,
      packageCode,
      orderType,
      employerId: employer.id,
      notifyUrl: appUrl(`/api/payments/tranzila/webhook`),
      successUrl: appUrl(`/dashboard/employer/billing?purchase=success`),
      failureUrl: appUrl(`/dashboard/employer/billing?purchase=failure`),
      contactName: employer.contactName,
      email: employer.billingEmail ?? auth.user.email,
      phone: auth.user.phone,
    });

    return NextResponse.json({ orderId: order.id, redirectUrl });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
