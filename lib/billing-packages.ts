/**
 * Single source of truth for purchasable packages.
 *
 * Prices are placeholders — the user will finalise pricing later. All
 * amounts are stored as integer agorot (1 NIS = 100 agorot) to avoid
 * float rounding on Tranzila's side.
 *
 * Credit packages: buy N job-ad credits, each ad runs for `weeks` weeks.
 * Subscription packages: candidate-database access for `weeks` weeks.
 */

export type CreditPackage = {
  code: string;
  ads: number;
  weeks: number;
  priceIls: number; // whole shekels
};

export type SubscriptionPackage = {
  code: string;
  weeks: number;
  priceIls: number;
};

export const CREDIT_PACKAGES: CreditPackage[] = [
  { code: "credits_3", ads: 3, weeks: 2, priceIls: 199 },
  { code: "credits_5", ads: 5, weeks: 2, priceIls: 299 },
  { code: "credits_10", ads: 10, weeks: 2, priceIls: 549 },
];

export const SUBSCRIPTION_PACKAGES: SubscriptionPackage[] = [
  { code: "sub_1week", weeks: 1, priceIls: 99 },
  { code: "sub_1month", weeks: 4, priceIls: 349 },
  { code: "sub_3month", weeks: 12, priceIls: 899 },
];

export function findCreditPackage(code: string): CreditPackage | null {
  return CREDIT_PACKAGES.find((p) => p.code === code) ?? null;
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
