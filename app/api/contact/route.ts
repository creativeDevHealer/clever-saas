import { NextResponse } from "next/server";

import { parseBody, serverErrorResponse } from "@/lib/api";
import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { contactRequestSchema } from "@/lib/validators";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/contact");
  const parsed = await parseBody(request, contactRequestSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const ip = getClientIp(request);
  const rateKey = `contact:${ip}`;
  const rateCheck = await consumeRateLimit(rateKey, 10, 10 * 60 * 1000);
  if (!rateCheck.allowed) {
    return jsonError(
      context,
      429,
      "Too many contact requests. Please try again later.",
    );
  }

  try {
    await prisma.contactRequest.create({
      data: {
        fullName: parsed.data.fullName.trim(),
        email: parsed.data.email.toLowerCase().trim(),
        phone: parsed.data.phone?.trim() || null,
        company: parsed.data.company?.trim() || null,
        source: parsed.data.source ?? null,
        message: parsed.data.message.trim(),
      },
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    logApiError(context, error, { ip });
    return serverErrorResponse();
  }
}
