import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { employerOnboardingSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile not found" }, { status: 404 });
  }

  return NextResponse.json({
    employer: auth.user.employer,
    subscription: auth.user.employer.subscription,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile not found" }, { status: 404 });
  }

  const parsed = await parseBody(request, employerOnboardingSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const { subscription, ...profileData } = parsed.data;

    const employer = await prisma.employerProfile.update({
      where: { id: auth.user.employer.id },
      data: profileData,
      include: { subscription: true },
    });

    let updatedSubscription = employer.subscription;

    if (subscription) {
      updatedSubscription = await prisma.employerSubscription.upsert({
        where: { employerId: employer.id },
        update: {
          ...subscription,
          expiresAt: subscription.expiresAt ? new Date(subscription.expiresAt) : undefined,
        },
        create: {
          employerId: employer.id,
          active: subscription.active ?? false,
          planType: subscription.planType ?? "BASIC",
          tokensRemaining: subscription.tokensRemaining ?? 0,
          durationWeeks: subscription.durationWeeks ?? 2,
          expiresAt: subscription.expiresAt ? new Date(subscription.expiresAt) : null,
        },
      });
    }

    return NextResponse.json({
      employer,
      subscription: updatedSubscription,
    });
  } catch (error) {
    console.error("PATCH /api/onboarding/employer failed", error);
    return serverErrorResponse();
  }
}
