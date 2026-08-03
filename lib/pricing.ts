import { prisma } from "./prisma";
import { ilsToAgorot } from "./billing-packages";

/**
 * Discount resolution for checkout (PRD §3.4, §5).
 *
 * Two percentage discounts can apply to the same purchase: an employer's
 * standing discount (§3.4) and a one-off coupon code (§5). The PRD defines
 * both as percentages but does not say how they combine.
 *
 * **The rule implemented here is "the better single discount wins".**
 * Adding them (20% + 15% = 35%) or compounding them (32%) both risk an
 * admin accidentally approving a near-free purchase by issuing a coupon to
 * an employer who already has a standing discount. Taking the maximum is
 * predictable, never surprises in the employer's favour, and still honours
 * whichever offer was the more generous one. This is the one place in
 * Phase 2 where the spec was silent and a choice had to be made — it is
 * isolated in `resolveDiscount` so changing it later is a one-line edit.
 */

export type DiscountSource = "COUPON" | "EMPLOYER_DISCOUNT" | "NONE";

export type ResolvedDiscount = {
  percent: number;
  source: DiscountSource;
  employerDiscountPercent: number;
  couponPercent: number;
};

export function resolveDiscount(input: {
  employerDiscountPercent?: number | null;
  couponPercent?: number | null;
}): ResolvedDiscount {
  const employerDiscountPercent = clampPercent(input.employerDiscountPercent ?? 0);
  const couponPercent = clampPercent(input.couponPercent ?? 0);

  const percent = Math.max(employerDiscountPercent, couponPercent);
  const source: DiscountSource =
    percent === 0
      ? "NONE"
      : couponPercent >= employerDiscountPercent
        ? "COUPON"
        : "EMPLOYER_DISCOUNT";

  return { percent, source, employerDiscountPercent, couponPercent };
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Apply a percentage to an agorot amount. Rounds to the nearest agora and
 * never returns a negative charge.
 */
export function applyDiscountToAgorot(amountAgorot: number, percent: number): number {
  const pct = clampPercent(percent);
  if (pct === 0) return amountAgorot;
  return Math.max(0, Math.round(amountAgorot * (1 - pct / 100)));
}

export type PriceBreakdown = {
  originalAmountAgorot: number;
  finalAmountAgorot: number;
  discountPercent: number;
  discountSource: DiscountSource;
};

export function buildPriceBreakdown(
  listPriceIls: number,
  discount: ResolvedDiscount,
): PriceBreakdown {
  const originalAmountAgorot = ilsToAgorot(listPriceIls);
  return {
    originalAmountAgorot,
    finalAmountAgorot: applyDiscountToAgorot(originalAmountAgorot, discount.percent),
    discountPercent: discount.percent,
    discountSource: discount.source,
  };
}

/**
 * The employer's currently-effective standing discount, or 0.
 *
 * A row counts when it is `active`, has started, and either has no end date
 * or has not yet reached it. At most one row per employer should be active
 * at a time (setting a new one deactivates the previous), but the query
 * takes the most recent regardless so a data anomaly degrades to "newest
 * wins" rather than to an error.
 */
export async function getActiveEmployerDiscountPercent(employerId: string): Promise<number> {
  const now = new Date();
  const row = await prisma.employerDiscount.findFirst({
    where: {
      employerId,
      active: true,
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    orderBy: { createdAt: "desc" },
    select: { discountPercent: true },
  });
  return row ? clampPercent(row.discountPercent) : 0;
}
