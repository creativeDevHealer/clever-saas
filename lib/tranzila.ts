/**
 * Tranzila hosted-checkout helpers.
 *
 * Flow:
 *  1. Server creates a `PaymentOrder` (status PENDING) and uses
 *     `buildTranzilaCheckoutUrl()` to produce the redirect URL.
 *  2. User is sent to `direct.tranzila.com/<terminal>/` with the built
 *     query string. They pay on Tranzila's page.
 *  3. On success Tranzila:
 *     a. Redirects the browser back to `success_url_address` (our billing
 *        page with a success flag).
 *     b. Fires a notification to `notify_url_address` (our webhook). The
 *        webhook is authoritative — success-redirect alone is not
 *        trustworthy because the user could close the tab before it
 *        fires.
 *  4. The webhook flips the order to COMPLETED and applies the package
 *     effect (grant credits / activate subscription).
 *
 * Docs: https://docs.tranzila.com/
 */

export type TranzilaCheckoutParams = {
  orderId: string;
  sumIls: number;
  packageCode: string;
  orderType: "CREDITS" | "SUBSCRIPTION";
  employerId: string;
  notifyUrl: string;
  successUrl: string;
  failureUrl: string;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
};

const TERMINAL = process.env.TRANZILA_TERMINAL ?? "deploy";

/** ISO 4217 currency id per Tranzila: 1 = ILS. */
const TRANZILA_CURRENCY_ILS = 1;

export function buildTranzilaCheckoutUrl(params: TranzilaCheckoutParams): string {
  const base = `https://direct.tranzila.com/${TERMINAL}/`;
  const query = new URLSearchParams();
  query.set("sum", String(params.sumIls));
  query.set("currency", String(TRANZILA_CURRENCY_ILS));
  query.set("orderid", params.orderId);
  // Tranzila forwards these custom fields unchanged in its notify
  // callback, which is how our webhook re-hydrates the order context
  // without needing to trust the orderid alone.
  query.set("u71", params.orderType);
  query.set("u72", params.packageCode);
  query.set("u73", params.employerId);
  query.set("notify_url_address", params.notifyUrl);
  query.set("success_url_address", params.successUrl);
  query.set("fail_url_address", params.failureUrl);
  // Prefill contact details so the user doesn't have to re-type.
  if (params.contactName) query.set("contact", params.contactName);
  if (params.email) query.set("email", params.email);
  if (params.phone) query.set("mobile", params.phone);
  // Single-capture transaction (no tokenisation / recurring). Matches
  // the PRD's "employer manually renews" model.
  query.set("cred_type", "1");
  return `${base}?${query.toString()}`;
}

export type TranzilaWebhookFields = {
  orderId: string;
  index: string | null;
  sumIls: number | null;
  orderType: "CREDITS" | "SUBSCRIPTION" | null;
  packageCode: string | null;
  employerId: string | null;
  raw: Record<string, string>;
};

/**
 * Tranzila sends the notify callback as a `GET` with query params (or a
 * form-encoded POST in some configurations). This helper accepts either.
 */
export function parseTranzilaWebhookFields(
  searchParams: URLSearchParams,
): TranzilaWebhookFields {
  const raw: Record<string, string> = {};
  for (const [key, value] of searchParams) raw[key] = value;

  const orderTypeRaw = raw["u71"]?.toUpperCase();
  const orderType =
    orderTypeRaw === "CREDITS" || orderTypeRaw === "SUBSCRIPTION"
      ? (orderTypeRaw as "CREDITS" | "SUBSCRIPTION")
      : null;

  const sumNum = Number(raw["sum"] ?? "");
  return {
    orderId: raw["orderid"] ?? "",
    index: raw["index"] ?? null,
    sumIls: Number.isFinite(sumNum) ? sumNum : null,
    orderType,
    packageCode: raw["u72"] ?? null,
    employerId: raw["u73"] ?? null,
    raw,
  };
}

/**
 * Tranzila's notify callback uses a `Response` field of "000" on success
 * (in some endpoints). Treat anything else as failure. Real integrations
 * should also verify the `index` by calling Tranzila's query API, but for
 * MVP we trust the webhook origin + orderId match.
 */
export function isSuccessfulTranzilaWebhook(raw: Record<string, string>): boolean {
  const response = raw["Response"] ?? raw["response"] ?? "";
  if (!response) return true; // some configs don't send Response at all
  return response === "000";
}
