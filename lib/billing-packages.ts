/**
 * Single source of truth for purchasable packages.
 *
 * Amounts are stored in whole shekels (ILS). Tranzila is charged the
 * integer price. For internal accounting we convert to agorot (1 NIS =
 * 100 agorot) to avoid float rounding.
 *
 * Three distinct catalogs:
 *
 *  1. CREDIT_PACKAGES — one-time purchase of N job-ad credits.
 *     Each credit grants one job posting that runs for `weeks` weeks.
 *     Catalog is the cross-product of {1, 2, 4, 8, 12, 15} ads and
 *     {2, 4} weeks — 12 SKUs total.
 *
 *  2. AD_SUBSCRIPTION_PACKAGES — monthly-recurring ad credit plan.
 *     Employer is charged `priceIls` every month; on each charge they
 *     receive `ads` new credits, each valid for a `weeks`-week ad run.
 *     Catalog is the cross-product of {2, 4, 8, 12, 15} ads and
 *     {2, 4} weeks — 10 SKUs total. Renews on the calendar anniversary
 *     of the initial charge; a failed renewal flips the subscription
 *     inactive immediately (no grace period).
 *
 *  3. SUBSCRIPTION_PACKAGES — candidate-database access subscription.
 *     Independent product from ad credits. Paying unlocks the paid
 *     Candidate Search; candidates must be opted in for an employer
 *     to see them.
 */

export type CreditPackage = {
  code: string;
  ads: number;
  weeks: number;
  priceIls: number;
  /** Stripe Price ID (one-time) — set via env vars, see stripePriceFor(). */
  stripePriceId?: string;
};

export type AdSubscriptionPackage = {
  code: string;
  ads: number;
  weeks: number;
  priceIls: number;
  /** Stripe Price ID (recurring monthly) — set via env vars. */
  stripePriceId?: string;
};

export type SubscriptionPackage = {
  code: string;
  weeks: number;
  priceIls: number;
  stripePriceId?: string;
};

export const CREDIT_PACKAGES: CreditPackage[] = [
  { code: "credits_1_2w", ads: 1, weeks: 2, priceIls: 297 },
  { code: "credits_1_4w", ads: 1, weeks: 4, priceIls: 397 },
  { code: "credits_2_2w", ads: 2, weeks: 2, priceIls: 550 },
  { code: "credits_2_4w", ads: 2, weeks: 4, priceIls: 750 },
  { code: "credits_4_2w", ads: 4, weeks: 2, priceIls: 1050 },
  { code: "credits_4_4w", ads: 4, weeks: 4, priceIls: 1400 },
  { code: "credits_8_2w", ads: 8, weeks: 2, priceIls: 2000 },
  { code: "credits_8_4w", ads: 8, weeks: 4, priceIls: 2650 },
  { code: "credits_12_2w", ads: 12, weeks: 2, priceIls: 2800 },
  { code: "credits_12_4w", ads: 12, weeks: 4, priceIls: 3800 },
  { code: "credits_15_2w", ads: 15, weeks: 2, priceIls: 3300 },
  { code: "credits_15_4w", ads: 15, weeks: 4, priceIls: 4350 },
];

export const AD_SUBSCRIPTION_PACKAGES: AdSubscriptionPackage[] = [
  { code: "adsub_2_2w", ads: 2, weeks: 2, priceIls: 450 },
  { code: "adsub_2_4w", ads: 2, weeks: 4, priceIls: 600 },
  { code: "adsub_4_2w", ads: 4, weeks: 2, priceIls: 850 },
  { code: "adsub_4_4w", ads: 4, weeks: 4, priceIls: 1050 },
  { code: "adsub_8_2w", ads: 8, weeks: 2, priceIls: 1500 },
  { code: "adsub_8_4w", ads: 8, weeks: 4, priceIls: 1950 },
  { code: "adsub_12_2w", ads: 12, weeks: 2, priceIls: 2000 },
  { code: "adsub_12_4w", ads: 12, weeks: 4, priceIls: 2600 },
  { code: "adsub_15_2w", ads: 15, weeks: 2, priceIls: 2100 },
  { code: "adsub_15_4w", ads: 15, weeks: 4, priceIls: 2850 },
];

export const SUBSCRIPTION_PACKAGES: SubscriptionPackage[] = [
  { code: "sub_1week", weeks: 1, priceIls: 99 },
  { code: "sub_1month", weeks: 4, priceIls: 349 },
  { code: "sub_3month", weeks: 12, priceIls: 899 },
];

export function findCreditPackage(code: string): CreditPackage | null {
  return CREDIT_PACKAGES.find((p) => p.code === code) ?? null;
}

export function findAdSubscriptionPackage(code: string): AdSubscriptionPackage | null {
  return AD_SUBSCRIPTION_PACKAGES.find((p) => p.code === code) ?? null;
}

export function findSubscriptionPackage(code: string): SubscriptionPackage | null {
  return SUBSCRIPTION_PACKAGES.find((p) => p.code === code) ?? null;
}

export function ilsToAgorot(priceIls: number): number {
  return Math.round(priceIls * 100);
}

export function agorotToIls(agorot: number): number {
  return agorot / 100;
}

/**
 * Resolve a Stripe Price ID for a package code at runtime. We read from
 * environment variables (STRIPE_PRICE_<CODE_UPPERCASE>) so the ops team
 * can rotate IDs without code changes, and so sandbox vs production
 * prices stay separated. Returns null if unset — the checkout route
 * throws a friendly error in that case.
 */
export function stripePriceFor(code: string): string | null {
  const envKey = `STRIPE_PRICE_${code.toUpperCase()}`;
  const value = process.env[envKey];
  return value && value.trim() ? value.trim() : null;
}
