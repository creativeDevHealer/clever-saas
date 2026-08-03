/**
 * Checkout coupon field (PRD §5.1). The employer types a code, this
 * returns the discount percentage and the updated price so the dialog can
 * show both before they confirm payment.
 *
 * Validation only — the code is not consumed here. Checkout re-validates
 * server-side when creating the order, and the webhook consumes it on
 * successful payment.
 */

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
  findAdSubscriptionPackage,
  findCreditPackage,
  findSubscriptionPackage,
} from "@/lib/billing-packages";
import { validateCoupon } from "@/lib/coupons";
import {
  buildPriceBreakdown,
  getActiveEmployerDiscountPercent,
  resolveDiscount,
} from "@/lib/pricing";

export const runtime = "nodejs";

const bodySchema = z.object({
  orderType: z.enum(["CREDITS", "SUBSCRIPTION", "AD_SUBSCRIPTION"]),
  packageCode: z.string().min(1),
  code: z.string().trim().min(1).max(64),
});

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/payments/coupon/validate");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) return jsonError(context, 404, "Employer profile missing");

  const parsed = await parseBody(request, bodySchema);
  if (!parsed.ok) return parsed.response;
  const { orderType, packageCode, code } = parsed.data;

  const pkg =
    orderType === "CREDITS"
      ? findCreditPackage(packageCode)
      : orderType === "AD_SUBSCRIPTION"
        ? findAdSubscriptionPackage(packageCode)
        : findSubscriptionPackage(packageCode);
  if (!pkg) return jsonError(context, 400, "Unknown package");

  try {
    const result = await validateCoupon({ code, orderType });
    if (!result.ok) {
      // 200 with valid:false rather than a 4xx — an unrecognised coupon is
      // a normal outcome of typing in a field, not a request error, and
      // the dialog needs the message to render inline.
      return NextResponse.json({ valid: false, error: result.error });
    }

    const employerDiscountPercent = await getActiveEmployerDiscountPercent(auth.user.employer.id);
    const discount = resolveDiscount({
      employerDiscountPercent,
      couponPercent: result.coupon.discountPercent,
    });
    const price = buildPriceBreakdown(pkg.priceIls, discount);

    return NextResponse.json({
      valid: true,
      code: result.coupon.code,
      couponPercent: result.coupon.discountPercent,
      employerDiscountPercent,
      // The applied percentage can differ from the coupon's own when the
      // employer already has a larger standing discount — see the
      // "better discount wins" rule in lib/pricing.ts.
      appliedPercent: price.discountPercent,
      appliedSource: price.discountSource,
      originalAmountAgorot: price.originalAmountAgorot,
      finalAmountAgorot: price.finalAmountAgorot,
    });
  } catch (err) {
    logApiError(context, err);
    return serverErrorResponse();
  }
}
