import { CouponProductType, type PaymentOrderType, type Prisma } from "@prisma/client";

import { prisma } from "./prisma";
import { clampPercent } from "./pricing";

/**
 * Coupon validation and redemption (PRD §5).
 *
 * Rules, straight from §5.2 and §14:
 *   - percentage discount only
 *   - single-use *globally* — the first successful redemption consumes it
 *   - after redemption the coupon is inactive permanently
 *
 * "First *successful* redemption" is the operative phrase: a coupon is
 * checked at checkout but only consumed once the payment actually
 * succeeds, so an abandoned checkout doesn't burn the code.
 */

/** Employer-facing failure messages, worded as PRD §5.1 specifies. */
export const COUPON_ERRORS = {
  INVALID: "Coupon code is invalid",
  USED: "Coupon code has already been used",
  INACTIVE: "Coupon code is no longer active",
  WRONG_PRODUCT: "Coupon code does not apply to this product",
} as const;

export type CouponError = (typeof COUPON_ERRORS)[keyof typeof COUPON_ERRORS];

export type ValidCoupon = {
  id: string;
  code: string;
  discountPercent: number;
  productType: CouponProductType;
};

export type CouponValidation =
  | { ok: true; coupon: ValidCoupon }
  | { ok: false; error: CouponError };

/** Codes are stored and compared uppercase so entry is case-insensitive. */
export function normalizeCouponCode(code: string): string {
  return code.trim().toUpperCase();
}

function productTypeFor(orderType: PaymentOrderType): CouponProductType {
  // AD_SUBSCRIPTION and SUBSCRIPTION are both recurring products; CREDITS
  // is the one-time job-posting purchase.
  return orderType === "CREDITS" ? CouponProductType.ONE_TIME : CouponProductType.SUBSCRIPTION;
}

/**
 * Check a code without consuming it. Used by the checkout coupon field
 * (PRD §5.1) and again server-side when the order is created — never
 * trust the client's earlier validation.
 */
export async function validateCoupon(input: {
  code: string;
  orderType: PaymentOrderType;
  now?: Date;
}): Promise<CouponValidation> {
  const code = normalizeCouponCode(input.code);
  if (!code) return { ok: false, error: COUPON_ERRORS.INVALID };

  const coupon = await prisma.coupon.findUnique({
    where: { code },
    select: {
      id: true,
      code: true,
      discountPercent: true,
      productType: true,
      active: true,
      expiresAt: true,
      redeemedAt: true,
    },
  });

  if (!coupon) return { ok: false, error: COUPON_ERRORS.INVALID };
  // Checked before `active`, because "already used" is the more useful
  // message when a code was consumed rather than retired.
  if (coupon.redeemedAt) return { ok: false, error: COUPON_ERRORS.USED };
  if (!coupon.active) return { ok: false, error: COUPON_ERRORS.INACTIVE };

  const now = input.now ?? new Date();
  if (coupon.expiresAt && coupon.expiresAt <= now) {
    return { ok: false, error: COUPON_ERRORS.INACTIVE };
  }

  const required = productTypeFor(input.orderType);
  if (coupon.productType !== CouponProductType.BOTH && coupon.productType !== required) {
    return { ok: false, error: COUPON_ERRORS.WRONG_PRODUCT };
  }

  return {
    ok: true,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      discountPercent: clampPercent(coupon.discountPercent),
      productType: coupon.productType,
    },
  };
}

/**
 * Consume a coupon and write its redemption record (PRD §5.3).
 *
 * The consuming update is conditional on `redeemedAt` still being null and
 * uses `updateMany`, so if two payments for the same code land at once
 * exactly one of them flips the latch — `count === 0` means the caller
 * lost the race. Prisma's `update` would throw a RecordNotFound instead,
 * which is harder to handle correctly at the call site.
 *
 * Returns false when the coupon was already consumed. Callers run this
 * from the payment webhook, where the money has already moved, so a false
 * return must be logged and investigated rather than reversed — it means
 * two purchases were discounted by a single-use code.
 */
export async function consumeCoupon(
  input: {
    couponId: string;
    couponCode: string;
    employerId: string;
    paymentOrderId: string;
    packageCode: string;
    originalAmountAgorot: number;
    discountPercent: number;
    finalAmountAgorot: number;
    isSubscription: boolean;
  },
  tx?: Prisma.TransactionClient,
): Promise<boolean> {
  const db = tx ?? prisma;
  const now = new Date();

  const claimed = await db.coupon.updateMany({
    where: { id: input.couponId, redeemedAt: null },
    data: {
      redeemedAt: now,
      redeemedByEmployerId: input.employerId,
      // §5.2: after redemption the coupon is inactive permanently.
      active: false,
    },
  });

  if (claimed.count === 0) return false;

  await db.couponRedemption.create({
    data: {
      couponId: input.couponId,
      couponCode: input.couponCode,
      employerId: input.employerId,
      paymentOrderId: input.paymentOrderId,
      packageCode: input.packageCode,
      originalAmountAgorot: input.originalAmountAgorot,
      discountPercent: input.discountPercent,
      finalAmountAgorot: input.finalAmountAgorot,
      isSubscription: input.isSubscription,
    },
  });

  return true;
}
