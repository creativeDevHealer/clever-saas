import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import { appUrl } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

/**
 * Returns a Stripe Customer Portal URL so the employer can update their
 * card, review invoices, and cancel subscriptions without us building
 * any of that UI. 402 if the employer hasn't checked out yet (no
 * Stripe Customer exists).
 */
export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/payments/stripe/portal");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }
  if (!auth.user.employer) return jsonError(context, 404, "Employer profile missing");

  try {
    const employer = (await prisma.employerProfile.findUnique({
      where: { id: auth.user.employer.id },
      select: { stripeCustomerId: true } as any,
    })) as { stripeCustomerId: string | null } | null;
    if (!employer?.stripeCustomerId) {
      return jsonError(context, 402, "No Stripe customer yet — make a purchase first.");
    }

    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: employer.stripeCustomerId,
      return_url: appUrl("/dashboard/employer/billing"),
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    logApiError(context, error);
    return NextResponse.json({ error: "Internal" }, { status: 500 });
  }
}
