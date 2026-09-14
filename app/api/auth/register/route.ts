import { UserStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { parseBody } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { normalizePhoneForStorage } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { registerSchema } from "@/lib/validators";

export const runtime = "nodejs";

function getRoleOnboardingRoute(role: "CANDIDATE" | "EMPLOYER") {
  return role === "EMPLOYER" ? "/onboarding?role=employer" : "/onboarding?role=candidate";
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/auth/register");
  const ip = getClientIp(request);
  const rateKey = `auth:register:${ip}`;
  const rateCheck = await consumeRateLimit(rateKey, 20, 10 * 60 * 1000);
  if (!rateCheck.allowed) {
    return jsonError(context, 429, "Too many registration attempts. Try again later.");
  }

  const parsed = await parseBody(request, registerSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { fullName, email, phone, password, role } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  const normalizedPhone = normalizePhoneForStorage(phone ?? null);

  try {
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) {
      return jsonError(context, 409, "Email already in use");
    }

    // A ban (PRD §8.2) also covers coming back under a new email with the
    // same phone. The message stays vague so it doesn't confirm a ban.
    if (normalizedPhone) {
      const banned = await prisma.user.findFirst({
        where: { phone: normalizedPhone, status: UserStatus.BANNED },
        select: { id: true },
      });
      if (banned) {
        return jsonError(
          context,
          403,
          "This phone number can't be used to open an account. Please contact support.",
        );
      }
    }

    // Create the Supabase auth user first so that we can link the DB row by
    // authUserId. `email_confirm: true` skips email verification for a
    // smoother signup flow; toggle in Supabase dashboard if you want
    // confirmation instead.
    const admin = getSupabaseAdminClient();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { fullName, phone: normalizedPhone },
    });

    if (createError || !created.user) {
      if (createError?.message?.toLowerCase().includes("already")) {
        return jsonError(context, 409, "Email already in use");
      }
      logApiError(context, createError, { phase: "supabase-create-user" });
      return jsonError(context, 500, "Failed to create account");
    }

    const authUserId = created.user.id;

    try {
      const createdUser = await prisma.user.create({
        data: {
          fullName,
          email: normalizedEmail,
          phone: normalizedPhone,
          authUserId,
          role: null,
        } as any,
        select: {
          id: true,
          role: true,
          fullName: true,
          email: true,
        },
      });

      // The welcome email is sent later, from /api/onboarding/role, once
      // the user picks their actual role — at registration the role is only
      // a guess from the landing-page variant and may be wrong (e.g. an
      // employer who signs up from the candidate landing). See PRD: employer
      // and candidate must receive different registration emails.
      return NextResponse.json({
        user: createdUser,
        nextRoute: getRoleOnboardingRoute(role),
      });
    } catch (dbError) {
      // Roll back the Supabase auth user if our DB insert fails, otherwise
      // the email is locked up in Supabase with no matching profile.
      await admin.auth.admin.deleteUser(authUserId).catch(() => undefined);
      throw dbError;
    }
  } catch (error) {
    logApiError(context, error);
    return jsonError(context, 500, "Internal server error");
  }
}
