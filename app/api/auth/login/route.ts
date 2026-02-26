import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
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
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const dashboardRoute = resolvePostAuthRoute({
      role: user.role,
      candidate: user.candidate,
      employer: user.employer,
    });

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
    console.error("POST /api/auth/login failed", error);
    return serverErrorResponse();
  }
}
