/**
 * Phone number normalization to E.164 for persistence.
 *
 * We default to Israeli (+972) dial code because the platform is Hebrew-
 * first, but tolerate numbers already in international format. The goal
 * is a consistent stored shape (e.g. "+972501234567") so WhatsApp deep
 * links, SMS providers, and future CRM exports all see the same thing.
 *
 * The function is defensive — if the input can't confidently be
 * normalized (garbage, short strings) it returns `null` and the caller
 * should decide whether to save as-entered or reject the update.
 */

const DEFAULT_COUNTRY_CODE = "972"; // Israel

/**
 * Convert any plausibly-Israeli or international-format phone to E.164
 * (leading `+`, digits only, no spaces/dashes/parens). Returns null for
 * strings that clearly aren't phone numbers.
 */
export function normalizePhoneToE164(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^\d]/g, "");
  if (digits.length < 7) return null;

  if (hasPlus) {
    return `+${digits}`;
  }

  // "00" is the common outbound international prefix in Europe/Israel.
  if (digits.startsWith("00")) {
    const rest = digits.slice(2);
    if (rest.length < 7) return null;
    return `+${rest}`;
  }

  // Israeli local format — "05X-XXX-XXXX" or "0X-XXX-XXXX" (9–10 digits
  // with a leading 0).
  if (digits.startsWith("0") && digits.length >= 9 && digits.length <= 11) {
    return `+${DEFAULT_COUNTRY_CODE}${digits.slice(1)}`;
  }

  // Bare digits, no leading 0 — assume Israeli unless the number is
  // already 12+ digits (someone typed the country code without a `+`).
  if (digits.length >= 12) {
    return `+${digits}`;
  }

  return `+${DEFAULT_COUNTRY_CODE}${digits}`;
}

/**
 * Null-safe wrapper: returns the normalized E.164 phone if the input can
 * be normalized, otherwise the original value (trimmed). Useful in
 * write paths where we want to normalize best-effort but not reject the
 * entire request over a phone edge case.
 */
export function normalizePhoneForStorage(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  return normalizePhoneToE164(trimmed) ?? trimmed;
}

/**
 * Render a phone for display. Strips the Israeli country code so users
 * see the familiar 10-digit local form (e.g. `+972502102595` →
 * `0502102595`). Non-Israeli numbers and unparseable strings are
 * returned as-is.
 */
export function formatPhoneForDisplay(raw: string | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  const trimmed = String(raw).trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/[^\d]/g, "");
  if (trimmed.startsWith("+972") || (!trimmed.startsWith("+") && digits.startsWith("972"))) {
    const rest = digits.slice(3);
    if (rest.length >= 8 && rest.length <= 10) {
      return `0${rest}`;
    }
  }
  return trimmed;
}
