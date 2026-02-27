import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe, resolveAppUrl } from "@/lib/stripe";
import { calculateCheckoutAmountCents } from "@/lib/subscription";
import { checkoutSessionSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/payments/checkout");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return jsonError(context, 404, "Employer profile missing");
  }

  const parsed = await parseBody(request, checkoutSessionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const appUrl = resolveAppUrl(request);
    const amountCents = calculateCheckoutAmountCents(
      parsed.data.planType,
      parsed.data.postingPackageSize,
      parsed.data.durationWeeks as 2 | 4,
    );
    const currency = "usd";
    const checkoutContext = parsed.data.context ?? "onboarding";
    const successUrl =
      checkoutContext === "dashboard"
        ? `${appUrl}/dashboard/employer?checkout_session={CHECKOUT_SESSION_ID}`
        : `${appUrl}/onboarding/employer/activation?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl =
      checkoutContext === "dashboard"
        ? `${appUrl}/dashboard/employer?payment=cancelled`
        : `${appUrl}/onboarding/employer/step-2?payment=cancelled`;

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: auth.user.email,
      client_reference_id: auth.user.employer.id,
      metadata: {
        employerId: auth.user.employer.id,
        userId: auth.user.id,
        planType: parsed.data.planType,
        postingPackageSize: String(parsed.data.postingPackageSize),
        durationWeeks: String(parsed.data.durationWeeks),
        amountCents: String(amountCents),
        currency,
      },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: amountCents,
            product_data: {
              name: `Clever ${parsed.data.planType} package`,
              description: `${parsed.data.postingPackageSize} postings - ${parsed.data.durationWeeks} weeks duration`,
            },
          },
        },
      ],
      success_url: successUrl,
      cancel_url: cancelUrl,
    });

    if (!session.url) {
      return jsonError(context, 500, "Failed to initialize Stripe Checkout session.");
    }

    await prisma.stripeCheckoutSession.upsert({
      where: { sessionId: session.id },
      update: {
        planType: parsed.data.planType,
        postingPackageSize: parsed.data.postingPackageSize,
        durationWeeks: parsed.data.durationWeeks,
        amountCents,
        currency,
        status: "PENDING",
      },
      create: {
        sessionId: session.id,
        employerId: auth.user.employer.id,
        userId: auth.user.id,
        planType: parsed.data.planType,
        postingPackageSize: parsed.data.postingPackageSize,
        durationWeeks: parsed.data.durationWeeks,
        amountCents,
        currency,
        status: "PENDING",
      },
    });

    return NextResponse.json({
      sessionId: session.id,
      checkoutUrl: session.url,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
