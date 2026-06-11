/**
 * Verify a WhatsApp verification code previously sent via
 * /api/verify/whatsapp/send.
 *
 * POST { phone, code } → { verified: true } on success.
 */

import { NextResponse } from "next/server";
import { z } from "zod";

import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyCode } from "@/lib/whatsapp-otp";

export const runtime = "nodejs";

const schema = z.object({
  phone: z.string().min(5).max(20),
  code: z.string().regex(/^\d{4,8}$/, "Code must be 4–8 digits."),
});

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/verify/whatsapp/verify");

  const ip = getClientIp(request);
  const ipLimit = await consumeRateLimit(`otp:wa:verify:ip:${ip}`, 40, 60 * 60 * 1000);
  if (!ipLimit.allowed) {
    return jsonError(context, 429, "Too many attempts. Please try again later.");
  }

  const json = await request.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return jsonError(context, 400, "A phone number and a numeric code are required.");
  }

  try {
    const result = await verifyCode(parsed.data.phone, parsed.data.code);
    if (result.ok) {
      return NextResponse.json({ verified: true, phone: result.e164 });
    }
    switch (result.reason) {
      case "invalid_phone":
        return jsonError(context, 400, "Invalid phone number.");
      case "expired":
        return jsonError(context, 410, "The code has expired. Request a new one.");
      case "too_many_attempts":
        return jsonError(context, 429, "Too many incorrect attempts. Request a new code.");
      case "mismatch":
        return jsonError(context, 400, "Incorrect code.");
    }
  } catch (err) {
    logApiError(context, err);
    return jsonError(context, 500, "Internal server error");
  }
}
