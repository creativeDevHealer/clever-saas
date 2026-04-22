import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";

import { parseBody } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validators";

export const runtime = "nodejs";

function resolvePostAuthRoute(user: {
  role: UserRole;
  candidate: { onboardingCompleted: boolean; onboardingStep: number } | null;
  employer: { onboardingCompleted: boolean } | null;
}) {
  if (user.role === UserRole.EMPLOYER) {
    if (!user.employer?.onboardingCompleted) {
      return "/onboarding/employer/step-2";
    }
    return "/dashboard/employer";
  }

  if (user.role === UserRole.CANDIDATE) {
    if (!user.candidate?.onboardingCompleted) {
      const step = user.candidate?.onboardingStep ?? 2;
      if (step >= 4) return "/onboarding/candidate/step-4";
      if (step === 3) return "/onboarding/candidate/step-3";
      return "/onboarding/candidate/step-2";
    }
    return "/dashboard/candidate";
  }

  return "/";
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/auth/login");
  const ip = getClientIp(request);
  const rateKey = `auth:login:${ip}`;
  const rateCheck = await consumeRateLimit(rateKey, 40, 10 * 60 * 1000);
  if (!rateCheck.allowed) {
    return jsonError(context, 429, "Too many login attempts. Try again later.");
  }

  const parsed = await parseBody(request, loginSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        role: true,
        fullName: true,
        email: true,
        passwordHash: true,
        candidate: {
          select: {
            onboardingCompleted: true,
            onboardingStep: true,
          },
        },
        employer: {
          select: {
            onboardingCompleted: true,
          },
        },
      },
    });

    if (!user) {
      return jsonError(context, 401, "Invalid credentials");
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return jsonError(context, 401, "Invalid credentials");
    }

    const dashboardRoute = user.role
      ? resolvePostAuthRoute({
        role: user.role,
        candidate: user.candidate,
        employer: user.employer,
      })
      : "/onboarding";

    const response = NextResponse.json({
      user: {
        id: user.id,
        role: user.role,
        fullName: user.fullName,
        email: user.email,
      },
      dashboardRoute,
    });
    await setSessionCookie(response, { uid: user.id, role: user.role });
    return response;
  } catch (error) {
    logApiError(context, error);
    return jsonError(context, 500, "Internal server error");
  }
}
