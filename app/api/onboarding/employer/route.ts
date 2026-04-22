import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  invalidateSessionCache,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { employerOnboardingSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/onboarding/employer");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return jsonError(context, 404, "Employer profile not found");
  }

  const employer = await prisma.employerProfile.findUnique({
    where: { id: auth.user.employer.id },
    include: { subscription: true },
  });

  if (!employer) {
    return jsonError(context, 404, "Employer profile not found");
  }

  return NextResponse.json({
    employer,
    subscription: employer.subscription,
  });
}

export async function PATCH(request: Request) {
  const context = createApiRequestContext(request, "/api/onboarding/employer");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return jsonError(context, 404, "Employer profile not found");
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

    if (auth.user.authUserId) invalidateSessionCache(auth.user.authUserId);

    return NextResponse.json({
      employer,
      subscription: updatedSubscription,
    });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
