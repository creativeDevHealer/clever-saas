/**
 * WhatsApp deep-link helpers. The goal is to produce a working `wa.me` URL
 * for a candidate phone, tolerant of Israeli-local (`05X-XXX-XXXX`) and
 * international (`+XX...`) formats. We assume Israel (IL, +972) when no
 * country code is present since the platform is Israeli-first, but fall
 * back to whatever the user typed for truly ambiguous values.
 *
 * Message templates are context-aware — after-application vs paid-database
 * outreach — so callers can pass the right one.
 */

const DEFAULT_COUNTRY_CODE = "972"; // Israel

/**
 * Strip everything non-digit and non-plus, keep a single leading `+`.
 */
function normalizeInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^\d]/g, "");
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Convert a phone string to digits-only E.164 (no `+`) suitable for wa.me.
 * Returns null if the input clearly isn't dialable.
 *
 * Rules (best-effort, no full libphonenumber parser):
 * - `+` prefix → treat digits as already in E.164, return them.
 * - Leading `00` → treat as international prefix, drop and return.
 * - Leading `0` + 9 digits (Israeli mobile `05X-XXX-XXXX` or landline) →
 *   replace the leading 0 with the Israeli country code (972).
 * - 7+ digits without a leading 0 → assume Israeli and prepend 972.
 * - Anything shorter than 7 digits → null.
 */
export function formatPhoneForWhatsApp(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const normalized = normalizeInput(phone);
  if (!normalized) return null;

  if (normalized.startsWith("+")) {
    const digits = normalized.slice(1);
    return digits.length >= 7 ? digits : null;
  }

  // Treat `00` as the international prefix (common in non-US dialing).
  if (normalized.startsWith("00")) {
    const digits = normalized.slice(2);
    return digits.length >= 7 ? digits : null;
  }

  // Israeli-local format.
  if (normalized.startsWith("0") && normalized.length >= 9 && normalized.length <= 11) {
    return `${DEFAULT_COUNTRY_CODE}${normalized.slice(1)}`;
  }

  // Bare digits — assume IL unless the number is clearly too long already
  // to need the prefix (12+ digits means someone typed the country code
  // without a leading `+`).
  if (normalized.length >= 7 && normalized.length < 12) {
    return `${DEFAULT_COUNTRY_CODE}${normalized}`;
  }

  if (normalized.length >= 12) {
    return normalized;
  }

  return null;
}

/**
 * Build a wa.me deep link. Returns null if the phone isn't dialable.
 * Always includes `text` as a prefilled message so the employer doesn't
 * have to retype context.
 */
export function buildWhatsAppUrl(
  phone: string | null | undefined,
  text?: string,
): string | null {
  const digits = formatPhoneForWhatsApp(phone);
  if (!digits) return null;
  const base = `https://wa.me/${digits}`;
  if (!text || !text.trim()) return base;
  const encoded = encodeURIComponent(text.trim());
  return `${base}?text=${encoded}`;
}

// ── Outbound WhatsApp sending (server-side, provider-agnostic) ────────────
//
// Env (at least one provider must be configured for sends to actually fire):
//   WHATSAPP_PROVIDER          "meta" | "twilio" | "none" (default "none")
//   META WhatsApp Cloud API:
//     WHATSAPP_META_PHONE_NUMBER_ID  the sending phone-number ID
//     WHATSAPP_META_ACCESS_TOKEN     permanent access token
//     WHATSAPP_META_TEMPLATE_INVITE  approved template name (e.g. "invite_to_apply_he")
//     WHATSAPP_META_TEMPLATE_LANG    BCP-47 language tag for the template (default "he")
//   Twilio:
//     TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_WHATSAPP_FROM
//
// If no provider is configured, `sendWhatsAppInvite` is a no-op with a
// console warning so dev/CI flows don't break on missing credentials.

export type WhatsAppSendResult = {
  sent: boolean;
  reason?: "no_provider" | "no_recipient_phone" | "api_error" | "network_error";
  status?: number;
  /** Provider message id when the send was accepted (Gupshup returns one). */
  messageId?: string;
};

export type WhatsAppInviteParams = {
  toPhone: string | null | undefined;
  candidateFirstName: string | null;
  jobTitle: string;
  employerName: string;
  jobUrl?: string | null;
};

export async function sendWhatsAppInvite(
  params: WhatsAppInviteParams,
): Promise<WhatsAppSendResult> {
  const digits = formatPhoneForWhatsApp(params.toPhone ?? null);
  if (!digits) return { sent: false, reason: "no_recipient_phone" };

  const provider = (process.env.WHATSAPP_PROVIDER ?? "none").toLowerCase();

  if (provider === "meta") return sendViaMeta(digits, params);
  if (provider === "twilio") return sendViaTwilio(digits, params);
  if (provider === "gupshup") return sendInviteViaGupshup(digits, params);

  console.warn(
    "[whatsapp] WHATSAPP_PROVIDER is not configured — skipping invite WhatsApp.",
    { to: digits, jobTitle: params.jobTitle },
  );
  return { sent: false, reason: "no_provider" };
}

async function sendInviteViaGupshup(
  digits: string,
  params: WhatsAppInviteParams,
): Promise<WhatsAppSendResult> {
  const templateId = process.env.GUPSHUP_TEMPLATE_INVITE;
  if (!templateId) {
    // No approved Gupshup invite template yet — only the Authentication
    // (OTP) template is live. Soft-fail so invites keep working via the
    // in-app + email channels until an invite template is approved.
    console.warn(
      "[whatsapp] Gupshup chosen but GUPSHUP_TEMPLATE_INVITE is unset — skipping invite WhatsApp.",
    );
    return { sent: false, reason: "no_provider" };
  }
  // Positional params must match the approved template body order.
  return sendGupshupTemplate({
    destination: digits,
    templateId,
    params: [
      params.candidateFirstName?.trim() || "",
      params.employerName.trim(),
      params.jobTitle.trim(),
      params.jobUrl?.trim() || "",
    ],
  });
}

async function sendViaMeta(
  digits: string,
  params: WhatsAppInviteParams,
): Promise<WhatsAppSendResult> {
  const phoneNumberId = process.env.WHATSAPP_META_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_META_ACCESS_TOKEN;
  const templateName = process.env.WHATSAPP_META_TEMPLATE_INVITE;
  const lang = process.env.WHATSAPP_META_TEMPLATE_LANG ?? "he";
  if (!phoneNumberId || !token || !templateName) {
    console.warn("[whatsapp] Meta provider chosen but env incomplete — skipping.");
    return { sent: false, reason: "no_provider" };
  }

  // Approved template body with positional params: {{1}} = recipient first
  // name, {{2}} = employer name, {{3}} = job title, {{4}} = job URL.
  // Empty strings for optional params keep the positional count stable so
  // the template passes Meta's matcher.
  const body = {
    messaging_product: "whatsapp",
    to: digits,
    type: "template",
    template: {
      name: templateName,
      language: { code: lang },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: params.candidateFirstName?.trim() || "" },
            { type: "text", text: params.employerName.trim() },
            { type: "text", text: params.jobTitle.trim() },
            { type: "text", text: params.jobUrl?.trim() || "" },
          ],
        },
      ],
    },
  };

  try {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[whatsapp] Meta API error", {
        status: res.status,
        body: text.slice(0, 500),
      });
      return { sent: false, reason: "api_error", status: res.status };
    }
    return { sent: true, status: res.status };
  } catch (err) {
    console.error("[whatsapp] Meta network error", err);
    return { sent: false, reason: "network_error" };
  }
}

async function sendViaTwilio(
  digits: string,
  params: WhatsAppInviteParams,
): Promise<WhatsAppSendResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  if (!accountSid || !authToken || !from) {
    console.warn("[whatsapp] Twilio provider chosen but env incomplete — skipping.");
    return { sent: false, reason: "no_provider" };
  }

  // Twilio uses a free-form body (requires you to be inside the 24h
  // session window, or to use a pre-registered Content template). For
  // MVP we send a plain message; replace with ContentSid once a template
  // is registered for cold outreach.
  const text = buildWhatsAppMessage({
    kind: "postApplication",
    candidateFirstName: params.candidateFirstName,
    jobTitle: params.jobTitle,
    employerName: params.employerName,
    jobUrl: params.jobUrl ?? null,
  });

  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          From: from,
          To: `whatsapp:+${digits}`,
          Body: text,
        }),
      },
    );
    if (!res.ok) {
      const rbody = await res.text().catch(() => "");
      console.error("[whatsapp] Twilio API error", {
        status: res.status,
        body: rbody.slice(0, 500),
      });
      return { sent: false, reason: "api_error", status: res.status };
    }
    return { sent: true, status: res.status };
  } catch (err) {
    console.error("[whatsapp] Twilio network error", err);
    return { sent: false, reason: "network_error" };
  }
}

/**
 * Generic plain-text WhatsApp send used by the notifications fan-out.
 * Only works through Twilio's free-form messaging (requires the user to
 * have messaged us in the last 24h, OR a pre-registered Content
 * template). Meta's WhatsApp Cloud API rejects free-form for cold
 * outreach — for that path you need an approved template, which we
 * only have for the "invite" flow (see `sendWhatsAppInvite`).
 *
 * When no provider is set / Meta is selected for a non-invite type, we
 * soft-fail and rely on email + in-app. Future work: add approved
 * templates per notification type and dispatch them through Meta.
 */
export async function sendWhatsAppText(input: {
  toPhone: string | null | undefined;
  text: string;
}): Promise<WhatsAppSendResult> {
  const digits = formatPhoneForWhatsApp(input.toPhone ?? null);
  if (!digits) return { sent: false, reason: "no_recipient_phone" };

  const provider = (process.env.WHATSAPP_PROVIDER ?? "none").toLowerCase();

  // Gupshup path: the approved notification template has a single variable
  // ({{1}} = the message). We pass the full text (greeting with name +
  // body + link) as {{1}}; sendGupshupTemplate flattens newlines so the
  // multi-line body is accepted as a template parameter.
  if (provider === "gupshup") {
    const templateId = process.env.GUPSHUP_TEMPLATE_NOTIFICATION;
    if (!templateId) {
      console.warn(
        "[whatsapp] Gupshup chosen but GUPSHUP_TEMPLATE_NOTIFICATION is unset — skipping notification WhatsApp.",
      );
      return { sent: false, reason: "no_provider" };
    }
    return sendGupshupTemplate({
      destination: digits,
      templateId,
      params: [input.text],
    });
  }

  if (provider !== "twilio") {
    // Meta needs an approved template per content shape; only the invite
    // template is approved today. Skip silently in dev / unconfigured
    // environments.
    return { sent: false, reason: "no_provider" };
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  if (!accountSid || !authToken || !from) {
    return { sent: false, reason: "no_provider" };
  }

  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          From: from,
          To: `whatsapp:+${digits}`,
          Body: input.text,
        }),
      },
    );
    if (!res.ok) {
      const rbody = await res.text().catch(() => "");
      console.error("[whatsapp] Twilio text API error", {
        status: res.status,
        body: rbody.slice(0, 500),
      });
      return { sent: false, reason: "api_error", status: res.status };
    }
    return { sent: true, status: res.status };
  } catch (err) {
    console.error("[whatsapp] Twilio text network error", err);
    return { sent: false, reason: "network_error" };
  }
}

// ── Gupshup (template messaging) ──────────────────────────────────────────
//
// Gupshup is wired in specifically for the approved Authentication / OTP
// template. Sending an approved template uses the form-urlencoded endpoint:
//
//   POST https://api.gupshup.io/wa/api/v1/template/msg
//   headers: { apikey, Content-Type: application/x-www-form-urlencoded }
//   body:    channel=whatsapp
//            source=<business number>        (GUPSHUP_SOURCE_NUMBER)
//            src.name=<app name>             (GUPSHUP_APP_NAME)
//            destination=<recipient digits>
//            template={"id":"<templateId>","params":["<v1>", ...]}
//
// Env:
//   GUPSHUP_API_KEY        partner/app API key (sk_...)
//   GUPSHUP_APP_NAME       app name registered with Gupshup (e.g. "CleverApp")
//   GUPSHUP_SOURCE_NUMBER  business WhatsApp number in E.164 digits (no '+')
//   GUPSHUP_TEMPLATE_OTP   approved Authentication template id ({{1}} = code)

const GUPSHUP_TEMPLATE_ENDPOINT = "https://api.gupshup.io/wa/api/v1/template/msg";

/**
 * WhatsApp/Meta reject template variables that contain newlines, tabs, or
 * 4+ consecutive spaces. Multi-line bodies (e.g. a notification's plain
 * text with a greeting, content, and a link on separate lines) must be
 * flattened to a single line before being sent as a template parameter.
 */
function sanitizeTemplateParam(value: string): string {
  return value
    .replace(/[\r\n]+/g, " ")
    .replace(/\t+/g, " ")
    .replace(/ {4,}/g, " ")
    .trim();
}

/**
 * Low-level: send an approved Gupshup WhatsApp template by id. `params`
 * are the positional body variables ({{1}}, {{2}}, ...). Returns a
 * soft-fail result rather than throwing so callers can fire-and-forget.
 */
export async function sendGupshupTemplate(input: {
  destination: string; // digits, no '+'
  templateId: string;
  params: string[];
}): Promise<WhatsAppSendResult> {
  const apiKey = process.env.GUPSHUP_API_KEY;
  const appName = process.env.GUPSHUP_APP_NAME;
  const source = process.env.GUPSHUP_SOURCE_NUMBER;
  if (!apiKey || !appName || !source) {
    console.warn(
      "[whatsapp] Gupshup env incomplete (need GUPSHUP_API_KEY, GUPSHUP_APP_NAME, GUPSHUP_SOURCE_NUMBER) — skipping.",
    );
    return { sent: false, reason: "no_provider" };
  }

  const body = new URLSearchParams({
    channel: "whatsapp",
    source,
    "src.name": appName,
    destination: input.destination,
    template: JSON.stringify({
      id: input.templateId,
      params: input.params.map(sanitizeTemplateParam),
    }),
  });

  try {
    const res = await fetch(GUPSHUP_TEMPLATE_ENDPOINT, {
      method: "POST",
      headers: {
        apikey: apiKey,
        "Content-Type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      body,
    });
    const text = await res.text().catch(() => "");
    if (!res.ok) {
      console.error("[whatsapp] Gupshup template API error", {
        status: res.status,
        body: text.slice(0, 500),
      });
      return { sent: false, reason: "api_error", status: res.status };
    }
    // Success body looks like {"status":"submitted","messageId":"..."}.
    let messageId: string | undefined;
    try {
      messageId = (JSON.parse(text) as { messageId?: string }).messageId;
    } catch {
      // Non-JSON success body — still treat 2xx as accepted.
    }
    return { sent: true, status: res.status, messageId };
  } catch (err) {
    console.error("[whatsapp] Gupshup network error", err);
    return { sent: false, reason: "network_error" };
  }
}

/**
 * Send a verification / OTP code over WhatsApp using the approved Gupshup
 * Authentication template (variable {{1}} = code). Provider-independent:
 * it always goes through Gupshup since that's where the auth template is
 * approved, regardless of WHATSAPP_PROVIDER.
 *
 * Soft-fails (sent: false) when Gupshup env / template id is missing so a
 * caller can fall back to email or surface a retry without throwing.
 */
export async function sendWhatsAppOtp(input: {
  toPhone: string | null | undefined;
  code: string;
}): Promise<WhatsAppSendResult> {
  const digits = formatPhoneForWhatsApp(input.toPhone ?? null);
  if (!digits) return { sent: false, reason: "no_recipient_phone" };

  const templateId = process.env.GUPSHUP_TEMPLATE_OTP;
  if (!templateId) {
    console.warn("[whatsapp] GUPSHUP_TEMPLATE_OTP is unset — cannot send OTP.");
    return { sent: false, reason: "no_provider" };
  }

  return sendGupshupTemplate({
    destination: digits,
    templateId,
    params: [input.code],
  });
}

export type WhatsAppMessageContext =
  | {
      kind: "postApplication";
      candidateFirstName?: string | null;
      jobTitle?: string | null;
      jobUrl?: string | null;
      employerName?: string | null;
    }
  | {
      kind: "databaseOutreach";
      candidateFirstName?: string | null;
      jobTitle?: string | null;
      jobUrl?: string | null;
      employerName?: string | null;
    };

/**
 * Build a context-appropriate prefilled message. Returns Hebrew because
 * the platform is Hebrew-first; swap in i18n if/when we localise these
 * templates properly. TEMPLATES PLACEHOLDER — finalise with stakeholders.
 */
export function buildWhatsAppMessage(ctx: WhatsAppMessageContext): string {
  const firstName = ctx.candidateFirstName?.trim();
  const jobTitle = ctx.jobTitle?.trim();
  const jobUrl = ctx.jobUrl?.trim();
  const employerName = ctx.employerName?.trim();

  const greeting = firstName ? `שלום ${firstName},` : "שלום,";
  const sender = employerName ? ` מטעם ${employerName}` : "";

  if (ctx.kind === "postApplication") {
    const lines = [
      greeting,
      "פנינו אלייך דרך פרופיל המועמד שלך ב-Clever לגביי מועמדות שהגשת למשרה שלנו.",
      "נשמח להתקדם בתהליך ולקבוע שיחה קצרה.",
    ];
    if (jobUrl) lines.push(`קישור למשרה: ${jobUrl}`);
    return lines.filter(Boolean).join("\n");
  }

  const lines = [
    greeting,
    jobTitle
      ? `פנינו אלייך דרך פרופיל המועמד שלך ב-Clever בנוגע למשרת ${jobTitle}${sender}.`
      : `פנינו אלייך דרך פרופיל המועמד שלך ב-Clever בנוגע למשרה אצלנו${sender}.`,
    "נשמח לקבוע שיחה קצרה אם הדבר מעניין אותך.",
  ];
  if (jobUrl) lines.push(`קישור למשרה: ${jobUrl}`);
  return lines.filter(Boolean).join("\n");
}
