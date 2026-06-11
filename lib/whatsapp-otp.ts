/**
 * WhatsApp verification-code (OTP) service — the live, end-to-end use of
 * the approved Gupshup Authentication template.
 *
 * Flow:
 *   1. `sendVerificationCode(phone)` — generate a 6-digit code, store it
 *      (Redis, 5-min TTL), and deliver it via `sendWhatsAppOtp` (Gupshup
 *      auth template, {{1}} = code). Throttled per number.
 *   2. `verifyCode(phone, code)` — compare against the stored code,
 *      bounded by a max-attempts guard, and consume it on success.
 *
 * Storage uses Upstash Redis when configured (shared across instances),
 * falling back to an in-memory map for single-process local dev.
 *
 * Codes are keyed by the E.164 digits of the phone, so the same number in
 * local (`05X…`) or international (`+972…`) form resolves to one entry.
 */

import { randomInt } from "node:crypto";

import { normalizePhoneToE164 } from "@/lib/phone";
import { consumeRateLimit } from "@/lib/rate-limit";
import { redis } from "@/lib/redis";
import { sendWhatsAppOtp, type WhatsAppSendResult } from "@/lib/whatsapp";

const CODE_TTL_MS = 5 * 60 * 1000; // a code is valid for 5 minutes
const MAX_VERIFY_ATTEMPTS = 5; // wrong guesses before the code is burned
const RESEND_COOLDOWN_MS = 60 * 1000; // min gap between sends to one number
const MAX_SENDS_PER_HOUR = 5; // per number, abuse cap
const CODE_DIGITS = 6;

type StoredOtp = { code: string; attempts: number };

// In-memory fallback for dev when Upstash isn't configured. Not shared
// across serverless instances — only correct for a single local process.
const memoryStore: Map<string, { value: StoredOtp; expiresAt: number }> =
  (globalThis as unknown as { __cleverOtpStore?: Map<string, { value: StoredOtp; expiresAt: number }> })
    .__cleverOtpStore ?? new Map();
(globalThis as unknown as { __cleverOtpStore?: typeof memoryStore }).__cleverOtpStore = memoryStore;

function storeKey(digits: string): string {
  return `otp:wa:${digits}`;
}

function toDigits(e164: string): string {
  return e164.replace(/[^\d]/g, "");
}

async function putOtp(digits: string, value: StoredOtp): Promise<void> {
  if (redis) {
    await redis.set(storeKey(digits), value, { px: CODE_TTL_MS });
    return;
  }
  memoryStore.set(storeKey(digits), { value, expiresAt: Date.now() + CODE_TTL_MS });
}

async function getOtp(digits: string): Promise<StoredOtp | null> {
  if (redis) {
    return (await redis.get<StoredOtp>(storeKey(digits))) ?? null;
  }
  const entry = memoryStore.get(storeKey(digits));
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryStore.delete(storeKey(digits));
    return null;
  }
  return entry.value;
}

async function delOtp(digits: string): Promise<void> {
  if (redis) {
    await redis.del(storeKey(digits));
    return;
  }
  memoryStore.delete(storeKey(digits));
}

export type SendCodeResult =
  | { ok: true; e164: string }
  | {
      ok: false;
      reason: "invalid_phone" | "cooldown" | "rate_limited" | "send_failed";
      detail?: WhatsAppSendResult;
    };

/**
 * Generate, store, and WhatsApp-deliver a verification code to `rawPhone`.
 * Returns `ok:false` with a reason on bad input, throttling, or a provider
 * send failure (in which case the stored code is rolled back).
 */
export async function sendVerificationCode(rawPhone: string): Promise<SendCodeResult> {
  const e164 = normalizePhoneToE164(rawPhone);
  if (!e164) return { ok: false, reason: "invalid_phone" };
  const digits = toDigits(e164);

  // Per-number throttling: a short cooldown plus an hourly cap.
  const cooldown = await consumeRateLimit(`otp:wa:cooldown:${digits}`, 1, RESEND_COOLDOWN_MS);
  if (!cooldown.allowed) return { ok: false, reason: "cooldown" };
  const hourly = await consumeRateLimit(`otp:wa:hourly:${digits}`, MAX_SENDS_PER_HOUR, 60 * 60 * 1000);
  if (!hourly.allowed) return { ok: false, reason: "rate_limited" };

  const code = String(randomInt(0, 10 ** CODE_DIGITS)).padStart(CODE_DIGITS, "0");
  await putOtp(digits, { code, attempts: 0 });

  const result = await sendWhatsAppOtp({ toPhone: e164, code });
  if (!result.sent) {
    // Don't leave a code the user can never receive.
    await delOtp(digits);
    return { ok: false, reason: "send_failed", detail: result };
  }
  return { ok: true, e164 };
}

export type VerifyResult =
  | { ok: true; e164: string }
  | { ok: false; reason: "invalid_phone" | "expired" | "too_many_attempts" | "mismatch" };

/**
 * Check `code` against the stored code for `rawPhone`. Consumes the code
 * on success; increments the attempt counter on mismatch and burns the
 * code once `MAX_VERIFY_ATTEMPTS` is reached.
 */
export async function verifyCode(rawPhone: string, code: string): Promise<VerifyResult> {
  const e164 = normalizePhoneToE164(rawPhone);
  if (!e164) return { ok: false, reason: "invalid_phone" };
  const digits = toDigits(e164);

  const stored = await getOtp(digits);
  if (!stored) return { ok: false, reason: "expired" };

  if (stored.attempts >= MAX_VERIFY_ATTEMPTS) {
    await delOtp(digits);
    return { ok: false, reason: "too_many_attempts" };
  }

  if (stored.code !== code.trim()) {
    await putOtp(digits, { code: stored.code, attempts: stored.attempts + 1 });
    return { ok: false, reason: "mismatch" };
  }

  await delOtp(digits);
  return { ok: true, e164 };
}
