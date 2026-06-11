/**
 * Send a WhatsApp verification code (Gupshup auth template).
 *
 * POST { phone } → { sent: true } on success. Rate-limited per IP here and
 * per phone number inside `sendVerificationCode`.
 */

import { NextResponse } from "next/server";
import { z } from "zod";

import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendVerificationCode } from "@/lib/whatsapp-otp";

export const runtime = "nodejs";

const schema = z.object({ phone: z.string().min(5).max(20) });

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/verify/whatsapp/send");

  const ip = getClientIp(request);
  const ipLimit = await consumeRateLimit(`otp:wa:ip:${ip}`, 20, 60 * 60 * 1000);
  if (!ipLimit.allowed) {
    return jsonError(context, 429, "Too many requests. Please try again later.");
  }

  const json = await request.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return jsonError(context, 400, "A valid phone number is required.");
  }

  try {
    const result = await sendVerificationCode(parsed.data.phone);
    if (result.ok) {
      return NextResponse.json({ sent: true });
    }
    switch (result.reason) {
      case "invalid_phone":
        return jsonError(context, 400, "Invalid phone number.");
      case "cooldown":
        return jsonError(context, 429, "Please wait a moment before requesting another code.");
      case "rate_limited":
        return jsonError(context, 429, "Too many codes requested for this number. Try again later.");
      case "send_failed":
        return jsonError(context, 502, "Couldn't send the verification code. Please try again.");
    }
  } catch (err) {
    logApiError(context, err);
    return jsonError(context, 500, "Internal server error");
  }
}
