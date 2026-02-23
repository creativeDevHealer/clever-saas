import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validators";

export const runtime = "nodejs";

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
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const response = NextResponse.json({
      user: {
        id: user.id,
        role: user.role,
        fullName: user.fullName,
        email: user.email,
      },
      dashboardRoute:
        user.role === "EMPLOYER" ? "/dashboard/employer" : "/dashboard/candidate",
    });
    await setSessionCookie(response, { uid: user.id, role: user.role });
    return response;
  } catch (error) {
    console.error("POST /api/auth/login failed", error);
    return serverErrorResponse();
  }
}
