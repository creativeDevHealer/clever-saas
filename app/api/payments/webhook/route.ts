import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import {
  finalizeCheckout,
  markCheckoutFailed,
  parseCheckoutMetadata,
} from "@/lib/subscription";

export const runtime = "nodejs";

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const metadata = parseCheckoutMetadata(session);
  if (!metadata) {
    return;
  }

  await finalizeCheckout(prisma, metadata);
}

async function handleCheckoutFailed(session: Stripe.Checkout.Session) {
  if (!session.id) {
    return;
  }
  await markCheckoutFailed(prisma, session.id);
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/payments/webhook");
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return jsonError(context, 400, "Missing Stripe webhook signature or secret.");
  }

  const payload = await request.text();

  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (error) {
    logApiError(context, error, { phase: "verify-signature" });
    return jsonError(context, 400, "Invalid signature.");
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired":
        await handleCheckoutFailed(event.data.object as Stripe.Checkout.Session);
        break;
      default:
        break;
    }
  } catch (error) {
    logApiError(context, error, { phase: "process-event", eventType: event.type });
    return jsonError(context, 500, "Webhook processing failed.");
  }

  return NextResponse.json({ received: true });
}
