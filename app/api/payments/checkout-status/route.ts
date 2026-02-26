import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { finalizeCheckout, parseCheckoutMetadata } from "@/lib/subscription";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("session_id");

  if (!sessionId) {
    return NextResponse.json({ error: "session_id is required" }, { status: 400 });
  }

  const checkoutRecord = await prisma.stripeCheckoutSession.findUnique({
    where: { sessionId },
    select: {
      status: true,
      employerId: true,
    },
  });

  if (checkoutRecord && checkoutRecord.employerId !== auth.user.employer.id) {
    return forbiddenResponse("You are not allowed to view this checkout session.");
  }

  if (checkoutRecord?.status === "COMPLETED") {
    return NextResponse.json({
      status: "paid",
      nextRoute: "/dashboard/employer",
    });
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const metadata = parseCheckoutMetadata(session);

    if (!metadata) {
      return NextResponse.json(
        { error: "Invalid checkout metadata on Stripe session." },
        { status: 400 },
      );
    }

    if (metadata.employerId !== auth.user.employer.id) {
      return forbiddenResponse("You are not allowed to view this checkout session.");
    }

    const isPaid =
      session.status === "complete" &&
      (session.payment_status === "paid" || session.payment_status === "no_payment_required");

    if (isPaid) {
      await finalizeCheckout(prisma, metadata);
      return NextResponse.json({
        status: "paid",
        nextRoute: "/dashboard/employer",
      });
    }

    if (session.status === "expired" || session.payment_status === "unpaid") {
      await prisma.stripeCheckoutSession.updateMany({
        where: { sessionId, status: { not: "COMPLETED" } },
        data: { status: "FAILED" },
      });

      return NextResponse.json({
        status: "failed",
      });
    }

    return NextResponse.json({
      status: "pending",
    });
  } catch (error) {
    console.error("GET /api/payments/checkout-status failed", error);
    return NextResponse.json(
      { error: "Failed to verify checkout session status." },
      { status: 500 },
    );
  }
}
