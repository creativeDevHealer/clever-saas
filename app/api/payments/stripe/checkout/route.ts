import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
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
import { appUrl } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

const bodySchema = z.object({
  orderType: z.enum(["CREDITS", "SUBSCRIPTION", "AD_SUBSCRIPTION"]),
  packageCode: z.string().min(1),
});

/**
 * Employer clicks Buy → we persist a PENDING `PaymentOrder`, create a
 * Stripe Checkout Session (mode=payment for CREDITS / SUBSCRIPTION,
 * mode=subscription for AD_SUBSCRIPTION), and return the hosted
 * checkout URL. The browser redirects there; Stripe's webhook fires
 * against /api/payments/stripe/webhook when payment completes.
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
    // the ID we pass in `client_reference_id` / metadata.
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

    // Both AD_SUBSCRIPTION (monthly ad credits) and SUBSCRIPTION
    // (candidate-database access) are now Stripe recurring
    // subscriptions. CREDITS remains a one-time charge.
    const isSubscription = orderType === "AD_SUBSCRIPTION" || orderType === "SUBSCRIPTION";
    // Embedded Checkout: Stripe renders inside our dialog via an iframe
    // it controls. `redirect_on_completion: "if_required"` keeps the user
    // in our dialog on success — Stripe only redirects when a payment
    // method genuinely requires it (e.g. some non-card flows). The
    // `return_url` is the fallback for that rare path.
    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
      redirect_on_completion: "if_required",
      mode: isSubscription ? "subscription" : "payment",
      customer: stripeCustomerId,
      client_reference_id: order.id,
      line_items: [{ price: stripePriceId, quantity: 1 }],
      return_url: appUrl(
        `/dashboard/employer/billing?purchase=success&order=${order.id}&session_id={CHECKOUT_SESSION_ID}`,
      ),
      // Stripe auto-creates an invoice for both payment and subscription
      // modes — we just flag invoice_creation on one-time payments so we
      // get the PDF URL in the webhook too.
      ...(isSubscription
        ? {}
        : { invoice_creation: { enabled: true } }),
      metadata: {
        orderId: order.id,
        orderType,
        packageCode,
        employerId: employer.id,
      },
      ...(isSubscription
        ? {
            subscription_data: {
              metadata: {
                orderId: order.id,
                packageCode,
                employerId: employer.id,
              },
            },
          }
        : {}),
      // No `payment_method_types` here — Stripe falls back to whatever
      // is enabled in Dashboard → Settings → Payment methods (card +
      // Apple Pay + Google Pay etc). The wallet buttons appear inside
      // the embedded checkout when the buyer's browser supports them.
      allow_promotion_codes: true,
    });

    if (!session.client_secret) {
      return jsonError(context, 500, "Stripe session did not return a client secret.");
    }

    return NextResponse.json({ orderId: order.id, clientSecret: session.client_secret });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
