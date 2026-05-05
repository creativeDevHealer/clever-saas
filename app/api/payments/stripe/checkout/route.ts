import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import {
  findAdSubscriptionPackage,
  findCreditPackage,
  findSubscriptionPackage,
  ilsToAgorot,
  stripePriceFor,
} from "@/lib/billing-packages";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

const bodySchema = z.object({
  orderType: z.enum(["CREDITS", "SUBSCRIPTION", "AD_SUBSCRIPTION"]),
  packageCode: z.string().min(1),
});

/**
 * Employer clicks Buy → we persist a PENDING `PaymentOrder` and create a
 * Stripe object whose client_secret drives our in-app Payment Element:
 *
 *   CREDITS  → PaymentIntent (one-time charge, ILS amount fixed by the
 *              package). `payment_intent.succeeded` webhook grants the
 *              credits.
 *
 *   AD_SUBSCRIPTION / SUBSCRIPTION → Subscription with
 *              `payment_behavior: "default_incomplete"`. Stripe creates
 *              a draft Invoice + PaymentIntent for the first cycle. We
 *              return that PaymentIntent's client_secret so the Payment
 *              Element can confirm. `customer.subscription.created` (or
 *              the first `invoice.paid`) sets up the local sub row.
 *
 * The Payment Element renders inside our own Hebrew-labelled dialog —
 * we moved off Stripe Embedded Checkout because Checkout doesn't ship a
 * Hebrew translation, while Elements does.
 *
 * On first checkout we create a Stripe Customer and persist its ID on
 * the EmployerProfile so later purchases and the Customer Portal see a
 * single unified history.
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/payments/stripe/checkout");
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
      : orderType === "AD_SUBSCRIPTION"
      ? findAdSubscriptionPackage(packageCode)
      : findSubscriptionPackage(packageCode);
  if (!pkg) return jsonError(context, 400, "Unknown package");

  const stripePriceId = stripePriceFor(packageCode);
  if (!stripePriceId) {
    return jsonError(
      context,
      500,
      `Stripe Price not configured for package ${packageCode}. Set STRIPE_PRICE_${packageCode.toUpperCase()} in env.`,
    );
  }

  try {
    const employer = (await prisma.employerProfile.findUnique({
      where: { id: auth.user.employer.id },
      select: {
        id: true,
        contactName: true,
        billingEmail: true,
        companyName: true,
        stripeCustomerId: true,
      } as any,
    })) as
      | {
          id: string;
          contactName: string | null;
          billingEmail: string | null;
          companyName: string | null;
          stripeCustomerId: string | null;
        }
      | null;
    if (!employer) return jsonError(context, 404, "Employer not found");

    const stripe = getStripe();

    // Reuse an existing Customer if we have one; otherwise create a new
    // Customer tied to this employer and save the ID. If the stored ID
    // is stale (e.g. created in Test mode while we now run in Live, or
    // deleted in Dashboard), Stripe throws "No such customer" — drop
    // the bad ID and recreate transparently.
    let stripeCustomerId = employer.stripeCustomerId;
    if (stripeCustomerId) {
      try {
        const existing = await stripe.customers.retrieve(stripeCustomerId);
        if ((existing as { deleted?: boolean }).deleted) {
          stripeCustomerId = null;
        }
      } catch (err) {
        if (
          err instanceof Error &&
          /no such customer/i.test(err.message)
        ) {
          stripeCustomerId = null;
        } else {
          throw err;
        }
      }
    }
    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: employer.billingEmail ?? auth.user.email,
        name: employer.companyName ?? employer.contactName ?? undefined,
        metadata: { employerId: employer.id, userId: auth.user.id },
      });
      stripeCustomerId = customer.id;
      await prisma.employerProfile.update({
        where: { id: employer.id },
        data: { stripeCustomerId } as any,
      });
    }

    // Persist the PaymentOrder first so the webhook can look it up by
    // the orderId we put in PaymentIntent / Subscription metadata.
    const order = await (prisma as any).paymentOrder.create({
      data: {
        employerId: employer.id,
        userId: auth.user.id,
        orderType,
        packageCode,
        amountAgorot: ilsToAgorot(pkg.priceIls),
        currency: "ILS",
        status: "PENDING",
        provider: "STRIPE",
      },
      select: { id: true },
    });

    const sharedMetadata = {
      orderId: order.id,
      orderType,
      packageCode,
      employerId: employer.id,
    };

    // Both AD_SUBSCRIPTION (monthly ad credits) and SUBSCRIPTION
    // (candidate-database access) are Stripe recurring subscriptions.
    // CREDITS is a one-time PaymentIntent.
    const isSubscription = orderType === "AD_SUBSCRIPTION" || orderType === "SUBSCRIPTION";

    if (!isSubscription) {
      const intent = await stripe.paymentIntents.create({
        amount: ilsToAgorot(pkg.priceIls),
        currency: "ils",
        customer: stripeCustomerId,
        description: `Clever — ${packageCode}`,
        receipt_email: employer.billingEmail ?? auth.user.email,
        // Let Stripe surface whatever payment methods are enabled in the
        // Dashboard (card + Apple/Google Pay etc). The wallets show up
        // automatically inside the Payment Element when the buyer's
        // browser supports them.
        automatic_payment_methods: { enabled: true },
        metadata: sharedMetadata,
      });
      if (!intent.client_secret) {
        return jsonError(context, 500, "Stripe PaymentIntent did not return a client secret.");
      }
      return NextResponse.json({
        orderId: order.id,
        clientSecret: intent.client_secret,
        mode: "payment",
      });
    }

    // Subscription: create with default_incomplete so the first cycle
    // requires our Payment Element confirmation. Expand the latest
    // invoice and its confirmation_secret / payment_intent so we can
    // hand the secret straight to the client.
    const subscription = await stripe.subscriptions.create({
      customer: stripeCustomerId,
      items: [{ price: stripePriceId }],
      payment_behavior: "default_incomplete",
      payment_settings: {
        save_default_payment_method: "on_subscription",
      },
      expand: ["latest_invoice.confirmation_secret", "latest_invoice.payment_intent"],
      metadata: sharedMetadata,
    });

    const clientSecret = await resolveSubscriptionClientSecret(
      stripe,
      subscription,
    );
    if (!clientSecret) {
      return jsonError(context, 500, "Subscription did not return a payment secret.");
    }

    return NextResponse.json({
      orderId: order.id,
      clientSecret,
      mode: "subscription",
      subscriptionId: subscription.id,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}

/**
 * Stripe's invoice payload changed across API versions:
 *   - Older: `latest_invoice.payment_intent.client_secret`
 *   - Newer: `latest_invoice.confirmation_secret.client_secret`
 * We try both and, as a last resort, retrieve the PaymentIntent directly
 * via its id so this code keeps working across SDK upgrades.
 */
async function resolveSubscriptionClientSecret(
  stripe: Stripe,
  subscription: Stripe.Subscription,
): Promise<string | null> {
  const latest = subscription.latest_invoice;
  if (!latest || typeof latest === "string") return null;
  const invoice = latest as Stripe.Invoice & {
    confirmation_secret?: { client_secret?: string | null } | null;
    payment_intent?: Stripe.PaymentIntent | string | null;
  };
  const fromConfirmation = invoice.confirmation_secret?.client_secret ?? null;
  if (fromConfirmation) return fromConfirmation;
  const pi = invoice.payment_intent;
  if (!pi) return null;
  if (typeof pi === "string") {
    const retrieved = await stripe.paymentIntents.retrieve(pi);
    return retrieved.client_secret ?? null;
  }
  return pi.client_secret ?? null;
}
