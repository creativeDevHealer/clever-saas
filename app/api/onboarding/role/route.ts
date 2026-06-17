import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { invalidateSessionCache, requireSession, unauthorizedResponse } from "@/lib/auth";
import { appUrl, buildWelcomeEmail, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const roleSelectionSchema = z.object({
  role: z.enum(["CANDIDATE", "EMPLOYER"]),
});

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/onboarding/role");
  const auth = await requireSession();
  if ("error" in auth) {
    return unauthorizedResponse();
  }

  const { user } = auth;

  const parsed = await parseBody(request, roleSelectionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { role } = parsed.data;

  if (user.role !== null && user.role === role) {
    return NextResponse.json({ success: true });
  }

  // First time this user commits to a role → send the role-specific
  // welcome email. Skipped on a later role switch so we don't re-welcome.
  const isFirstRoleSelection = user.role === null;

  try {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        role,
        candidate:
          role === "CANDIDATE" && !user.candidate
            ? {
              create: {
                onboardingStep: 1,
                onboardingCompleted: false,
                whatsappConsent: true,
              },
            }
            : undefined,
        employer:
          role === "EMPLOYER" && !user.employer
            ? {
              create: {
                onboardingCompleted: false,
                postingDurationWeeks: 2,
                // Gift: 2 free 2-week ads on registration. `postingPackageSize`
                // is a denormalized UI-display field that mirrors the credit
                // count, so seed it to match the gifted bucket below.
                postingPackageSize: 2,
                subscription: {
                  create: {
                    active: false,
                    planType: "BASIC",
                    // `tokensRemaining` is the denormalized sum of all four
                    // bucket fields; keep it in sync with the seeded bucket.
                    tokensRemaining: 2,
                    durationWeeks: 2,
                    postsTwoWeekOneTime: 2,
                  },
                },
              },
            }
            : undefined,
      },
    });

    if (user.authUserId) invalidateSessionCache(user.authUserId);

    // Role-specific welcome email — employer vs candidate get different copy.
    // Fire-and-forget; no-op if email isn't configured.
    if (isFirstRoleSelection && updated.email) {
      const welcome = buildWelcomeEmail({
        fullName: updated.fullName,
        role,
        loginUrl: appUrl(
          role === "EMPLOYER" ? "/onboarding?role=employer" : "/onboarding?role=candidate",
        ),
      });
      void sendMail({
        to: { email: updated.email, name: updated.fullName },
        subject: welcome.subject,
        html: welcome.html,
        text: welcome.text,
      }).catch((err) => logApiError(context, err, { phase: "welcome-mail" }));
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
