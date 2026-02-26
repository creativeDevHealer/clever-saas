import {
  type PrismaClient,
  SubscriptionType,
} from "@prisma/client";
import type Stripe from "stripe";

export type CheckoutMetadata = {
  sessionId: string;
  employerId: string;
  userId: string;
  planType: SubscriptionType;
  postingPackageSize: number;
  durationWeeks: 2 | 4;
  amountCents: number;
  currency: string;
};

const BASIC_PER_POSTING_CENTS = 3900;
const PREMIUM_PER_POSTING_CENTS = 5900;

function isSubscriptionType(value: string): value is SubscriptionType {
  return value === SubscriptionType.BASIC || value === SubscriptionType.PREMIUM;
}

function parsePositiveInt(value: string | undefined) {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export function calculateCheckoutAmountCents(
  planType: SubscriptionType,
  postingPackageSize: number,
  durationWeeks: 2 | 4,
) {
  const base =
    planType === SubscriptionType.PREMIUM
      ? PREMIUM_PER_POSTING_CENTS
      : BASIC_PER_POSTING_CENTS;
  const durationMultiplier = durationWeeks === 4 ? 1.8 : 1;
  return Math.round(base * postingPackageSize * durationMultiplier);
}

export function parseCheckoutMetadata(
  session: Stripe.Checkout.Session,
): CheckoutMetadata | null {
  const metadata = session.metadata ?? {};
  const planType = metadata.planType;
  const postingPackageSize = parsePositiveInt(metadata.postingPackageSize);
  const durationWeeks = parsePositiveInt(metadata.durationWeeks);
  const amountCents = parsePositiveInt(metadata.amountCents);

  if (
    !session.id ||
    !metadata.employerId ||
    !metadata.userId ||
    !isSubscriptionType(planType ?? "") ||
    !postingPackageSize ||
    !amountCents ||
    (durationWeeks !== 2 && durationWeeks !== 4)
  ) {
    return null;
  }

  return {
    sessionId: session.id,
    employerId: metadata.employerId,
    userId: metadata.userId,
    planType: planType as SubscriptionType,
    postingPackageSize,
    durationWeeks: durationWeeks as 2 | 4,
    amountCents,
    currency: metadata.currency ?? session.currency ?? "usd",
  };
}

export async function markCheckoutFailed(
  prisma: PrismaClient,
  sessionId: string,
) {
  await prisma.stripeCheckoutSession.updateMany({
    where: {
      sessionId,
      status: { not: "COMPLETED" },
    },
    data: {
      status: "FAILED",
    },
  });
}

export async function finalizeCheckout(
  prisma: PrismaClient,
  checkout: CheckoutMetadata,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.stripeCheckoutSession.findUnique({
      where: { sessionId: checkout.sessionId },
      select: { id: true, status: true },
    });

    if (existing?.status === "COMPLETED") {
      return {
        alreadyProcessed: true,
      };
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + checkout.durationWeeks * 7 * 24 * 60 * 60 * 1000,
    );

    const subscription = await tx.employerSubscription.upsert({
      where: { employerId: checkout.employerId },
      create: {
        employerId: checkout.employerId,
        active: true,
        planType: checkout.planType,
        tokensRemaining: checkout.postingPackageSize,
        durationWeeks: checkout.durationWeeks,
        expiresAt,
      },
      update: {
        active: true,
        planType: checkout.planType,
        durationWeeks: checkout.durationWeeks,
        expiresAt,
        tokensRemaining: {
          increment: checkout.postingPackageSize,
        },
      },
    });

    await tx.employerProfile.update({
      where: { id: checkout.employerId },
      data: {
        onboardingCompleted: true,
        postingPackageSize: subscription.tokensRemaining,
        postingDurationWeeks: checkout.durationWeeks,
      },
    });

    if (existing) {
      await tx.stripeCheckoutSession.update({
        where: { sessionId: checkout.sessionId },
        data: {
          planType: checkout.planType,
          postingPackageSize: checkout.postingPackageSize,
          durationWeeks: checkout.durationWeeks,
          amountCents: checkout.amountCents,
          currency: checkout.currency,
          status: "COMPLETED",
          completedAt: now,
        },
      });
    } else {
      await tx.stripeCheckoutSession.create({
        data: {
          sessionId: checkout.sessionId,
          employerId: checkout.employerId,
          userId: checkout.userId,
          planType: checkout.planType,
          postingPackageSize: checkout.postingPackageSize,
          durationWeeks: checkout.durationWeeks,
          amountCents: checkout.amountCents,
          currency: checkout.currency,
          status: "COMPLETED",
          completedAt: now,
        },
      });
    }

    return {
      alreadyProcessed: false,
      tokensRemaining: subscription.tokensRemaining,
    };
  });
}
