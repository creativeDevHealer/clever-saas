import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { requireSession, setSessionCookie, unauthorizedResponse } from "@/lib/auth";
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
    const response = NextResponse.json({ success: true });
    await setSessionCookie(response, {
      uid: user.id,
      role: user.role,
    });
    return response;
  }

  try {
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        role,
        candidate:
          role === "CANDIDATE" && !user.candidate
            ? {
              create: {
                onboardingStep: 1,
                onboardingCompleted: false,
              },
            }
            : undefined,
        employer:
          role === "EMPLOYER" && !user.employer
            ? {
              create: {
                onboardingCompleted: false,
                postingDurationWeeks: 2,
                postingPackageSize: 0,
                subscription: {
                  create: {
                    active: false,
                    planType: "BASIC",
                    tokensRemaining: 5,
                    durationWeeks: 2,
                  },
                },
              },
            }
            : undefined,
      },
      select: {
        id: true,
        role: true,
      },
    });

    const response = NextResponse.json({ success: true });
    await setSessionCookie(response, {
      uid: updatedUser.id,
      role: updatedUser.role!,
    });
    return response;
  } catch (error) {
    logApiError(context, error);
    return serverErrorResponse();
  }
}
