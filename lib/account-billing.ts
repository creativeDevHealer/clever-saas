import { CustomDealStatus, CustomDealType } from "@prisma/client";

import { prisma } from "./prisma";
import { getStripe } from "./stripe";

/**
 * Billing side of account moderation and deletion (PRD §8.2).
 *
 * Recurring billing runs in Stripe (see the webhook route), so blocking an
 * account has to reach Stripe too — otherwise a suspended employer keeps
 * being charged for a product they cannot use.
 *
 *   pause  → suspension. `pause_collection: void` stops invoices being
 *            collected without ending the subscription, so a restore can
 *            pick up where it left off.
 *   resume → restore from a suspension.
 *   cancel → ban or deletion. Stripe then sends
 *            `customer.subscription.deleted`, which the webhook already turns
 *            into `active: false`; the rows are also flipped here so the
 *            panel reflects it without waiting on the webhook.
 *
 * Stripe calls are best-effort: a failure comes back as a warning for the
 * admin instead of undoing the moderation — access is already blocked at the
 * session guard either way.
 */

export type BillingAction = "pause" | "resume" | "cancel";

async function recurringSubscriptionIds(employerProfileId: string): Promise<string[]> {
  const employer = await prisma.employerProfile.findUnique({
    where: { id: employerProfileId },
    select: {
      adSubscription: { select: { stripeSubscriptionId: true, active: true } },
      subscription: { select: { stripeDbSubscriptionId: true, active: true } },
      customDeals: {
        where: { status: CustomDealStatus.ACTIVE, stripeSubscriptionId: { not: null } },
        select: { stripeSubscriptionId: true },
      },
    },
  });
  if (!employer) return [];

  // A custom subscription deal and its AdSubscription share one Stripe id.
  const ids = new Set<string>();
  if (employer.adSubscription?.active && employer.adSubscription.stripeSubscriptionId) {
    ids.add(employer.adSubscription.stripeSubscriptionId);
  }
  if (employer.subscription?.active && employer.subscription.stripeDbSubscriptionId) {
    ids.add(employer.subscription.stripeDbSubscriptionId);
  }
  for (const deal of employer.customDeals) {
    if (deal.stripeSubscriptionId) ids.add(deal.stripeSubscriptionId);
  }
  return [...ids];
}

export async function applyEmployerBillingAction(
  employerProfileId: string,
  action: BillingAction,
): Promise<{ warnings: string[] }> {
  const warnings: string[] = [];
  const ids = await recurringSubscriptionIds(employerProfileId);

  if (ids.length > 0) {
    let stripe: ReturnType<typeof getStripe> | null = null;
    try {
      stripe = getStripe();
    } catch {
      warnings.push("Stripe is not configured, so recurring billing was not updated.");
    }

    for (const id of stripe ? ids : []) {
      try {
        if (action === "pause") {
          await stripe!.subscriptions.update(id, { pause_collection: { behavior: "void" } });
        } else if (action === "resume") {
          await stripe!.subscriptions.update(id, { pause_collection: "" });
        } else {
          await stripe!.subscriptions.cancel(id);
        }
      } catch (err) {
        console.error(`[account-billing] ${action} failed for ${id}`, err);
        const detail = err instanceof Error ? err.message : "unknown error";
        warnings.push(`Could not ${action} Stripe subscription ${id}: ${detail}`);
      }
    }
  }

  if (action === "cancel") {
    const now = new Date();
    // Also covers pre-Stripe (Tranzila) ad plans, which have no Stripe id.
    await prisma.adSubscription.updateMany({
      where: { employerId: employerProfileId, active: true },
      data: { active: false },
    });
    await prisma.employerSubscription.updateMany({
      where: { employerId: employerProfileId, active: true, stripeDbSubscriptionId: { not: null } },
      data: { active: false, expiresAt: now },
    });
    await prisma.customDeal.updateMany({
      where: {
        employerId: employerProfileId,
        type: CustomDealType.SUBSCRIPTION,
        status: CustomDealStatus.ACTIVE,
      },
      data: { status: CustomDealStatus.CANCELLED, cancelledAt: now },
    });
  }

  return { warnings };
}
