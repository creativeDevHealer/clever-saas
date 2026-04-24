/**
 * Outbound transactional email via MailerSend REST API.
 *
 * Env:
 *   MAILERSEND_API_KEY       — required. If unset, `sendMail` is a no-op
 *                              (logged as a warning) so local/dev flows
 *                              don't fail just because credentials aren't
 *                              set up yet.
 *   MAILERSEND_FROM_EMAIL    — sender email (must be a verified domain in
 *                              the MailerSend dashboard). Falls back to
 *                              `noreply@clever.sale`.
 *   MAILERSEND_FROM_NAME     — sender display name. Falls back to "Clever".
 *   APP_URL                  — used to build absolute URLs in email bodies.
 */

export type SendMailParams = {
  to: { email: string; name?: string | null };
  subject: string;
  html: string;
  text?: string;
};

export type SendMailResult = {
  sent: boolean;
  reason?: "no_api_key" | "api_error" | "network_error";
  status?: number;
};

export async function sendMail(params: SendMailParams): Promise<SendMailResult> {
  const apiKey = process.env.MAILERSEND_API_KEY;
  if (!apiKey) {
    // Not configured yet — treat as a soft-fail so caller flows succeed.
    console.warn(
      "[mail] MAILERSEND_API_KEY is not set — skipping email send.",
      { to: params.to.email, subject: params.subject },
    );
    return { sent: false, reason: "no_api_key" };
  }

  const fromEmail = process.env.MAILERSEND_FROM_EMAIL ?? "noreply@clever.sale";
  const fromName = process.env.MAILERSEND_FROM_NAME ?? "Clever";

  try {
    const response = await fetch("https://api.mailersend.com/v1/email", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: { email: fromEmail, name: fromName },
        to: [{ email: params.to.email, name: params.to.name ?? undefined }],
        subject: params.subject,
        html: params.html,
        text: params.text ?? htmlToText(params.html),
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error("[mail] MailerSend API error", {
        status: response.status,
        body: body.slice(0, 500),
        to: params.to.email,
        subject: params.subject,
      });
      return { sent: false, reason: "api_error", status: response.status };
    }

    return { sent: true, status: response.status };
  } catch (err) {
    console.error("[mail] MailerSend network error", err);
    return { sent: false, reason: "network_error" };
  }
}

/** Crude plain-text fallback for emails that only ship HTML. */
function htmlToText(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Absolute URL builder for links placed in email bodies. Falls back to a
 * reasonable default so tests don't have to set APP_URL.
 */
export function appUrl(path = "/"): string {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

// ── Templates ──────────────────────────────────────────────────────────────

export function buildInviteEmail(input: {
  candidateName: string | null;
  jobTitle: string;
  employerName: string;
  note: string | null;
  applyUrl: string;
}): { subject: string; html: string; text: string } {
  const greetingName = input.candidateName?.trim() || "";
  const greeting = greetingName ? `שלום ${greetingName},` : "שלום,";
  const subject = `${input.employerName} מזמינים אותך להגיש מועמדות: ${input.jobTitle}`;

  const notePart = input.note
    ? `<p style="margin:16px 0;padding:14px 16px;background:#f6f8fc;border-radius:10px;font-size:14px;line-height:1.6;color:#334155;white-space:pre-wrap;">${escapeHtml(input.note)}</p>`
    : "";

  const html = `<!doctype html>
<html dir="rtl" lang="he">
<body style="margin:0;padding:24px;background:#f7f8fb;font-family:Arial,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;box-shadow:0 10px 30px rgba(15,23,42,0.08);">
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">${escapeHtml(input.employerName)} מזמינים אותך להגיש מועמדות</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      הם מעוניינים בפרופיל שלך עבור המשרה:
      <strong style="color:#2146f5;">${escapeHtml(input.jobTitle)}</strong>.
    </p>
    ${notePart}
    <div style="margin:24px 0 16px;">
      <a href="${input.applyUrl}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#2146f5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;">
        צפייה במשרה והגשת מועמדות
      </a>
    </div>
    <p style="margin:16px 0 0;font-size:12px;color:#94a3b8;">נשלח באמצעות Clever.</p>
  </div>
</body>
</html>`;

  const text = [
    greeting,
    `${input.employerName} מזמינים אותך להגיש מועמדות למשרה: ${input.jobTitle}.`,
    input.note ? `\nהודעה מהמעסיק:\n${input.note}\n` : "",
    `לצפייה בפרטי המשרה ולהגשת מועמדות: ${input.applyUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ── Shared email layout ───────────────────────────────────────────────────

function emailLayout(bodyInner: string): string {
  return `<!doctype html>
<html dir="rtl" lang="he">
<body style="margin:0;padding:24px;background:#f7f8fb;font-family:Arial,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;box-shadow:0 10px 30px rgba(15,23,42,0.08);">
    ${bodyInner}
    <p style="margin:24px 0 0;font-size:12px;color:#94a3b8;">נשלח באמצעות Clever.</p>
  </div>
</body>
</html>`;
}

function emailButton(href: string, label: string): string {
  return `<div style="margin:24px 0 16px;">
    <a href="${href}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#2146f5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;">
      ${escapeHtml(label)}
    </a>
  </div>`;
}

// ── Welcome email ─────────────────────────────────────────────────────────

export function buildWelcomeEmail(input: {
  fullName: string | null;
  role: "CANDIDATE" | "EMPLOYER";
  loginUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.fullName?.trim() ? `שלום ${input.fullName.trim()},` : "שלום,";
  const subject =
    input.role === "EMPLOYER"
      ? "ברוכים הבאים ל־Clever — פלטפורמת הגיוס לסוכני מכירות"
      : "ברוכים הבאים ל־Clever — מצאו את משרת המכירות הבאה שלכם";

  const roleCopy =
    input.role === "EMPLOYER"
      ? "השלימו את הפרופיל העסקי שלכם, הגדירו משרות ראשונות והתחילו לקבל מועמדים מותאמים."
      : "השלימו את הפרופיל שלכם, מלאו את הקריטריונים והתחילו לקבל הצעות עבודה מותאמות.";

  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">ברוכים הבאים ל־Clever</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">${roleCopy}</p>
    ${emailButton(input.loginUrl, "מעבר למערכת")}
  `);

  const text = [
    greeting,
    "ברוכים הבאים ל־Clever.",
    roleCopy,
    `מעבר למערכת: ${input.loginUrl}`,
  ].join("\n");

  return { subject, html, text };
}

// ── Password-reset request email ──────────────────────────────────────────
//
// The hosted recovery flow (Supabase) sends its own reset email when
// `resetPasswordForEmail` is called. This template is for cases where we
// want to send a custom reset link ourselves — kept here so the MailerSend
// templates stay in one place.

export function buildPasswordResetEmail(input: {
  resetUrl: string;
}): { subject: string; html: string; text: string } {
  const subject = "איפוס סיסמה — Clever";
  const html = emailLayout(`
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">איפוס סיסמה</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">קיבלנו בקשה לאפס את הסיסמה בחשבון שלך.</p>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">לחצו על הקישור למטה כדי לבחור סיסמה חדשה. הקישור בתוקף למשך 60 דקות.</p>
    ${emailButton(input.resetUrl, "בחירת סיסמה חדשה")}
    <p style="margin:12px 0 0;font-size:12px;color:#94a3b8;">אם לא ביקשת איפוס — תוכל להתעלם מהמייל הזה בשקט.</p>
  `);
  const text = [
    "איפוס סיסמה ב־Clever.",
    "לחצו על הקישור למטה כדי לבחור סיסמה חדשה (בתוקף 60 דקות):",
    input.resetUrl,
    "",
    "אם לא ביקשת איפוס — ניתן להתעלם מהמייל.",
  ].join("\n");
  return { subject, html, text };
}

// ── Order receipt email ───────────────────────────────────────────────────

export function buildOrderReceiptEmail(input: {
  fullName: string | null;
  orderType: "CREDITS" | "SUBSCRIPTION";
  packageLabel: string;
  amountIls: number;
  orderId: string;
  billingUrl: string;
  invoiceUrl?: string | null;
}): { subject: string; html: string; text: string } {
  const greeting = input.fullName?.trim() ? `שלום ${input.fullName.trim()},` : "שלום,";
  const typeLabel = input.orderType === "CREDITS" ? "קרדיטים למשרות" : "מנוי למאגר המועמדים";
  const subject = `קבלה מ־Clever — ${typeLabel}`;

  const invoiceSection = input.invoiceUrl
    ? `<p style="margin:12px 0 0;font-size:14px;">קישור לחשבונית: <a href="${input.invoiceUrl}" style="color:#2146f5;">הורדת חשבונית</a></p>`
    : "";

  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">תודה על הרכישה</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      התשלום התקבל בהצלחה. פרטי הרכישה:
    </p>
    <div style="margin:12px 0;padding:14px 16px;background:#f6f8fc;border-radius:10px;font-size:14px;line-height:1.8;color:#334155;">
      <div><strong>סוג:</strong> ${escapeHtml(typeLabel)}</div>
      <div><strong>חבילה:</strong> ${escapeHtml(input.packageLabel)}</div>
      <div><strong>סכום:</strong> ₪${input.amountIls.toLocaleString("he-IL")}</div>
      <div><strong>מספר הזמנה:</strong> ${escapeHtml(input.orderId)}</div>
    </div>
    ${invoiceSection}
    ${emailButton(input.billingUrl, "מעבר לעמוד החיוב")}
  `);

  const text = [
    greeting,
    "תודה על הרכישה ב־Clever.",
    `סוג: ${typeLabel}`,
    `חבילה: ${input.packageLabel}`,
    `סכום: ₪${input.amountIls.toLocaleString("he-IL")}`,
    `מספר הזמנה: ${input.orderId}`,
    input.invoiceUrl ? `חשבונית: ${input.invoiceUrl}` : "",
    `מעבר לעמוד החיוב: ${input.billingUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

// ── Subscription expiry reminder ──────────────────────────────────────────

export function buildSubscriptionExpiryEmail(input: {
  fullName: string | null;
  daysRemaining: number;
  expiresAtLabel: string;
  renewUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.fullName?.trim() ? `שלום ${input.fullName.trim()},` : "שלום,";
  const subject =
    input.daysRemaining <= 0
      ? "המנוי שלך למאגר המועמדים פג היום"
      : `המנוי שלך למאגר המועמדים יפוג בעוד ${input.daysRemaining} ימים`;

  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">${escapeHtml(subject)}</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      כדי להמשיך לגשת למאגר המועמדים בתשלום, יש לחדש את המנוי עד ${escapeHtml(input.expiresAtLabel)}.
    </p>
    ${emailButton(input.renewUrl, "חידוש מנוי")}
  `);

  const text = [
    greeting,
    subject + ".",
    `כדי להמשיך לגשת למאגר בתשלום, יש לחדש עד ${input.expiresAtLabel}.`,
    `חידוש: ${input.renewUrl}`,
  ].join("\n");

  return { subject, html, text };
}
