import type Stripe from "stripe";

/**
 * Applying our percentage discounts to Stripe (PRD §5, §6).
 *
 * The two product shapes need different mechanisms:
 *
 *   CREDITS (one-time) → a PaymentIntent, whose `amount` we compute
 *     ourselves. The discount never leaves our database; we simply charge
 *     less. Nothing in this file is involved.
 *
 *   SUBSCRIPTION / AD_SUBSCRIPTION → a Stripe Subscription built from a
 *     *fixed* Price ID (see stripePriceFor in lib/billing-packages.ts).
 *     A fixed Price cannot be altered per-customer, so a percentage has to
 *     be expressed as a real Stripe Coupon attached to the subscription.
 *     That is what this file provides.
 *
 *   Custom deals (§6) → an arbitrary agreed price, which no fixed Price ID
 *     can express, so those create an ad-hoc Price instead. See
 *     `createCustomDealPrice`.
 */

/**
 * Deterministic id so we create at most one Stripe Coupon per
 * (percent, duration) pair rather than littering the account with a new
 * object per checkout.
 */
function couponId(percent: number, duration: "once" | "forever"): string {
  return `clever_pct_${percent}_${duration}`;
}

/**
 * Get — or lazily create — a Stripe Coupon for a percentage discount.
 *
 * `duration: "once"` is right for a single-use coupon code, which should
 * discount only the first invoice. `"forever"` is right for an employer's
 * standing discount (§3.4: "applies to all future purchases"), which
 * should keep discounting every renewal.
 */
export async function ensureStripePercentCoupon(
  stripe: Stripe,
  percent: number,
  duration: "once" | "forever",
): Promise<string> {
  const id = couponId(percent, duration);

  try {
    const existing = await stripe.coupons.retrieve(id);
    if (!(existing as { deleted?: boolean }).deleted) return id;
  } catch (err) {
    // "No such coupon" is the expected first-time path; anything else is
    // a real failure and should surface.
    if (!(err instanceof Error && /no such coupon/i.test(err.message))) throw err;
  }

  await stripe.coupons.create({
    id,
    percent_off: percent,
    duration,
    name: `Clever ${percent}% (${duration})`,
  });
  return id;
}

/**
 * Create an ad-hoc Stripe Price for a custom deal (PRD §6).
 *
 * Custom deals are negotiated one-offs whose price appears in no
 * catalogue, so there is no pre-configured STRIPE_PRICE_* env var to read.
 * A one-time deal gets a one-off Price; a monthly deal gets a recurring
 * one so Stripe drives the renewals.
 */
export async function createCustomDealPrice(
  stripe: Stripe,
  input: {
    dealId: string;
    employerId: string;
    amountAgorot: number;
    recurring: boolean;
    productName: string;
  },
): Promise<string> {
  const price = await stripe.prices.create({
    currency: "ils",
    unit_amount: input.amountAgorot,
    ...(input.recurring ? { recurring: { interval: "month" as const } } : {}),
    product_data: { name: input.productName },
    metadata: { dealId: input.dealId, employerId: input.employerId },
  });
  return price.id;
}
