import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

import { parseBody } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validators";

export const runtime = "nodejs";

function getRoleOnboardingRoute(role: "CANDIDATE" | "EMPLOYER") {
  return role === "EMPLOYER" ? "/onboarding?role=employer" : "/onboarding?role=candidate";
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/auth/register");
  const ip = getClientIp(request);
  const rateKey = `auth:register:${ip}`;
  const rateCheck = consumeRateLimit(rateKey, 20, 10 * 60 * 1000);
  if (!rateCheck.allowed) {
    return jsonError(context, 429, "Too many registration attempts. Try again later.");
  }

  const parsed = await parseBody(request, registerSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { fullName, email, phone, password, role } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true },
    });
    if (existing) {
      return jsonError(context, 409, "Email already in use");
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const createdUser = await prisma.user.create({
      data: {
        fullName,
        email: email.toLowerCase(),
        phone: phone ?? null,
        passwordHash,
        role: role as UserRole,
        candidate:
          role === "CANDIDATE"
            ? {
                create: {
                  onboardingStep: 1,
                  onboardingCompleted: false,
                },
              }
            : undefined,
        employer:
          role === "EMPLOYER"
            ? {
                create: {
                  onboardingCompleted: false,
                  postingDurationWeeks: 2,
                  postingPackageSize: 0,
                  subscription: {
                    create: {
                      active: false,
                      planType: "BASIC",
                      tokensRemaining: 0,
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
        fullName: true,
        email: true,
      },
    });

    const response = NextResponse.json({
      user: createdUser,
      nextRoute: getRoleOnboardingRoute(role),
    });
    await setSessionCookie(response, { uid: createdUser.id, role: createdUser.role });
    return response;
  } catch (error) {
    logApiError(context, error);
    return jsonError(context, 500, "Internal server error");
  }
}
