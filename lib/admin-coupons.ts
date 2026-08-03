import { CouponProductType, Prisma } from "@prisma/client";

/**
 * Coupon list filters (PRD §5.2), shared by the list route and the CSV
 * export so a filtered view and its export cannot disagree.
 *
 * A coupon's state is derived rather than stored: `redeemedAt` wins over
 * `active`, and an expiry in the past reads as expired. Keeping that
 * derivation in one place means the filter, the list badge and the export
 * all use the same vocabulary.
 */

export const COUPON_STATUSES = ["AVAILABLE", "REDEEMED", "EXPIRED", "INACTIVE"] as const;
export type CouponStatusFilter = (typeof COUPON_STATUSES)[number];

export function buildCouponWhere(searchParams: URLSearchParams): Prisma.CouponWhereInput {
  const and: Prisma.CouponWhereInput[] = [];
  const now = new Date();

  const status = searchParams.get("status")?.trim();
  if (status === "AVAILABLE") {
    and.push({
      redeemedAt: null,
      active: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    });
  } else if (status === "REDEEMED") {
    and.push({ redeemedAt: { not: null } });
  } else if (status === "EXPIRED") {
    and.push({ redeemedAt: null, expiresAt: { lte: now } });
  } else if (status === "INACTIVE") {
    and.push({ redeemedAt: null, active: false });
  }

  const productType = searchParams.get("productType")?.trim();
  if (
    productType === CouponProductType.ONE_TIME ||
    productType === CouponProductType.SUBSCRIPTION ||
    productType === CouponProductType.BOTH
  ) {
    and.push({ productType });
  }

  const q = searchParams.get("q")?.trim();
  if (q) {
    and.push({
      OR: [
        { code: { contains: q, mode: "insensitive" } },
        { reason: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  return and.length > 0 ? { AND: and } : {};
}

/** The single derived status shown in the UI for one coupon row. */
export function couponStatus(
  coupon: { redeemedAt: Date | null; active: boolean; expiresAt: Date | null },
  now = new Date(),
): "REDEEMED" | "INACTIVE" | "EXPIRED" | "ACTIVE" {
  if (coupon.redeemedAt) return "REDEEMED";
  if (!coupon.active) return "INACTIVE";
  if (coupon.expiresAt && coupon.expiresAt <= now) return "EXPIRED";
  return "ACTIVE";
}

/** Redemption-log filters (PRD §5.3). */
export function buildRedemptionWhere(
  searchParams: URLSearchParams,
): Prisma.CouponRedemptionWhereInput {
  const and: Prisma.CouponRedemptionWhereInput[] = [];

  const q = searchParams.get("q")?.trim();
  if (q) {
    and.push({
      OR: [
        { couponCode: { contains: q, mode: "insensitive" } },
        { packageCode: { contains: q, mode: "insensitive" } },
        { employer: { companyName: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  const type = searchParams.get("type")?.trim();
  if (type === "SUBSCRIPTION") and.push({ isSubscription: true });
  else if (type === "ONE_TIME") and.push({ isSubscription: false });

  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"));
  if (from || to) and.push({ createdAt: { gte: from, lte: to } });

  return and.length > 0 ? { AND: and } : {};
}

function parseDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
