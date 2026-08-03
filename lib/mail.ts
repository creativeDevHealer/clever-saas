/**
 * Outbound transactional email via Resend REST API.
 *
 * Env:
 *   RESEND_API_KEY     — required. If unset, `sendMail` is a no-op (logged
 *                        as a warning) so local/dev flows don't fail just
 *                        because credentials aren't set up yet.
 *   RESEND_FROM_EMAIL  — sender email (must live on a domain you've
 *                        verified in the Resend dashboard). Falls back to
 *                        `noreply@clvr.co.il` (the production domain).
 *   RESEND_FROM_NAME   — sender display name. Falls back to "Clever".
 *   APP_URL            — used to build absolute URLs in email bodies.
 *
 * Notes:
 *  - Resend expects `from` as a single string formatted "Name <email>".
 *    `to` is an array of bare addresses; recipient display name isn't
 *    supported by the REST API, only by the SDK's tagged variant — we
 *    intentionally stay on plain fetch to avoid the dependency.
 *  - On error we log and return `{ sent: false }`. Callers should treat
 *    email as best-effort: the in-app notification is the source of truth,
 *    email is a courtesy on top.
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
  id?: string;
};

function formatFromHeader(email: string, name: string): string {
  // Resend's `from` is a single header-style string. Sanitize the display
  // name so a stray "<" or quote can't break the parse.
  const cleanName = name.replace(/["<>]/g, "").trim();
  return cleanName ? `${cleanName} <${email}>` : email;
}

export async function sendMail(params: SendMailParams): Promise<SendMailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    // Not configured yet — treat as a soft-fail so caller flows succeed.
    console.warn(
      "[mail] RESEND_API_KEY is not set — skipping email send.",
      { to: params.to.email, subject: params.subject },
    );
    return { sent: false, reason: "no_api_key" };
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL ?? "noreply@clvr.co.il";
  const fromName = process.env.RESEND_FROM_NAME ?? "Clever";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: formatFromHeader(fromEmail, fromName),
        to: [params.to.email],
        subject: params.subject,
        html: params.html,
        text: params.text ?? htmlToText(params.html),
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error("[mail] Resend API error", {
        status: response.status,
        body: body.slice(0, 500),
        to: params.to.email,
        subject: params.subject,
      });
      return { sent: false, reason: "api_error", status: response.status };
    }

    // Resend returns `{ id: "..." }` on success. Surface it so callers can
    // log/correlate with the Resend dashboard.
    let id: string | undefined;
    try {
      const payload = (await response.json()) as { id?: string };
      id = payload?.id;
    } catch {
      /* non-JSON body — ignore */
    }
    return { sent: true, status: response.status, id };
  } catch (err) {
    console.error("[mail] Resend network error", err);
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

  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">${escapeHtml(input.employerName)} מזמינים אותך להגיש מועמדות</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      הם מעוניינים בפרופיל שלך עבור המשרה:
      <strong style="color:#2146f5;">${escapeHtml(input.jobTitle)}</strong>.
    </p>
    ${notePart}
    ${emailButton(input.applyUrl, "צפייה במשרה והגשת מועמדות")}
  `);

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

// Brand logo for the email header — a blue rounded badge with a white "C".
// Built as a table cell (with bgcolor) so it renders without a hosted image
// and degrades gracefully in Outlook (a blue square if border-radius is
// dropped). Swap the <td> for an <img src="…"> if a hosted logo is provided.
function emailLogo(): string {
  return `<div style="text-align:center;margin:0 0 20px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;">
      <tr>
        <td bgcolor="#2146f5" align="center" valign="middle" width="48" height="48" style="width:48px;height:48px;background:#2146f5;border-radius:14px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:26px;font-weight:700;text-align:center;line-height:48px;">C</td>
      </tr>
    </table>
  </div>`;
}

function emailLayout(bodyInner: string): string {
  return `<!doctype html>
<html dir="rtl" lang="he">
<body style="margin:0;padding:24px;background:#f7f8fb;font-family:Arial,sans-serif;color:#0f172a;direction:rtl;text-align:right;">
  <div dir="rtl" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;box-shadow:0 10px 30px rgba(15,23,42,0.08);direction:rtl;text-align:right;">
    ${emailLogo()}
    ${bodyInner}
    <p style="margin:24px 0 0;font-size:12px;color:#94a3b8;">נשלח באמצעות Clever.</p>
  </div>
</body>
</html>`;
}

/**
 * Render an admin-authored template override (PRD §10.4) inside the same
 * branded shell as the built-in emails.
 *
 * The admin writes plain text, so it is escaped and its line breaks become
 * paragraphs — an override can never inject markup into the mail, which
 * matters because this content reaches real inboxes.
 */
export function buildOverrideEmail(input: {
  subject: string;
  body: string;
  actionUrl?: string | null;
  actionLabel?: string | null;
}): { subject: string; html: string; text: string } {
  const paragraphs = input.body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.7;">${escapeHtml(block).replaceAll(
          "\n",
          "<br />",
        )}</p>`,
    )
    .join("");

  const inner =
    paragraphs +
    (input.actionUrl && input.actionLabel
      ? emailButton(input.actionUrl, input.actionLabel)
      : "");

  return {
    subject: input.subject,
    html: emailLayout(inner),
    text: input.body,
  };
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

// ── New application received (employer) ───────────────────────────────────

export function buildNewApplicationEmail(input: {
  employerName: string | null;
  jobTitle: string;
  candidateName: string;
  matchPercent: number | null;
  candidatesUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.employerName?.trim() ? `שלום ${input.employerName.trim()},` : "שלום,";
  const subject = `מועמדות חדשה למשרה: ${input.jobTitle}`;
  const matchLine =
    input.matchPercent != null
      ? `<p style="margin:0 0 12px;font-size:14px;color:#475569;">אחוז התאמה: <strong style="color:#2146f5;">${input.matchPercent}%</strong></p>`
      : "";
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">מועמדות חדשה התקבלה</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      ${escapeHtml(input.candidateName)} הגיש/ה מועמדות למשרה
      <strong style="color:#2146f5;">${escapeHtml(input.jobTitle)}</strong>.
    </p>
    ${matchLine}
    ${emailButton(input.candidatesUrl, "צפייה במועמדים")}
  `);
  const text = [
    greeting,
    `${input.candidateName} הגיש/ה מועמדות למשרה ${input.jobTitle}.`,
    input.matchPercent != null ? `אחוז התאמה: ${input.matchPercent}%` : "",
    `צפייה במועמדים: ${input.candidatesUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
  return { subject, html, text };
}

// ── Candidate applied from invite (employer) ──────────────────────────────

export function buildApplicationFromInviteEmail(input: {
  employerName: string | null;
  jobTitle: string;
  candidateName: string;
  candidatesUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.employerName?.trim() ? `שלום ${input.employerName.trim()},` : "שלום,";
  const subject = `${input.candidateName} הגיש/ה מועמדות מההזמנה ששלחת — ${input.jobTitle}`;
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">המועמד שהזמנת הגיש מועמדות</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      <strong>${escapeHtml(input.candidateName)}</strong> הגיש/ה מועמדות למשרה
      <strong style="color:#2146f5;">${escapeHtml(input.jobTitle)}</strong>
      בעקבות ההזמנה ששלחת.
    </p>
    ${emailButton(input.candidatesUrl, "צפייה במועמדים")}
  `);
  const text = [
    greeting,
    `${input.candidateName} הגיש/ה מועמדות למשרה ${input.jobTitle} בעקבות ההזמנה ששלחת.`,
    `צפייה במועמדים: ${input.candidatesUrl}`,
  ].join("\n");
  return { subject, html, text };
}

// ── Job posting expiring (T-3 / T-1) — employer ───────────────────────────

export function buildJobExpiringEmail(input: {
  employerName: string | null;
  jobTitle: string;
  daysRemaining: number;
  billingUrl: string;
  renewUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.employerName?.trim() ? `שלום ${input.employerName.trim()},` : "שלום,";
  const dayLabel =
    input.daysRemaining <= 1 ? "מחר" : `בעוד ${input.daysRemaining} ימים`;
  const subject = `המשרה "${input.jobTitle}" תפוג ${dayLabel}`;
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">תוקף המשרה מסתיים ${escapeHtml(dayLabel)}</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      פרסום המשרה <strong style="color:#2146f5;">${escapeHtml(input.jobTitle)}</strong>
      יסתיים ${escapeHtml(dayLabel)}. ניתן לחדש או לפרסם מחדש כדי להמשיך לקבל מועמדים.
    </p>
    ${emailButton(input.renewUrl, "חידוש המשרה")}
    <p style="margin:16px 0 0;font-size:13px;color:#475569;">
      או <a href="${input.billingUrl}" style="color:#2146f5;">מעבר לעמוד החיוב</a> לרכישת חבילה חדשה.
    </p>
  `);
  const text = [
    greeting,
    `המשרה "${input.jobTitle}" תפוג ${dayLabel}.`,
    `חידוש: ${input.renewUrl}`,
    `חיוב: ${input.billingUrl}`,
  ].join("\n");
  return { subject, html, text };
}

// ── Payment failed (employer) ─────────────────────────────────────────────

export function buildPaymentFailedEmail(input: {
  employerName: string | null;
  amountIls: number | null;
  billingUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.employerName?.trim() ? `שלום ${input.employerName.trim()},` : "שלום,";
  const amountLine =
    input.amountIls != null
      ? `<p style="margin:0 0 12px;font-size:14px;color:#475569;">סכום החיוב: ₪${input.amountIls.toLocaleString("he-IL")}</p>`
      : "";
  const subject = "התשלום לא עבר — Clever";
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">התשלום לא עבר</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      נסיון החיוב האחרון נכשל. כדי להמשיך להשתמש בשירות יש לעדכן את אמצעי התשלום.
    </p>
    ${amountLine}
    ${emailButton(input.billingUrl, "עדכון אמצעי תשלום")}
  `);
  const text = [
    greeting,
    "ניסיון החיוב האחרון נכשל.",
    input.amountIls != null ? `סכום: ₪${input.amountIls.toLocaleString("he-IL")}` : "",
    `עדכון אמצעי תשלום: ${input.billingUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
  return { subject, html, text };
}

// ── Support chat reply (both roles) ───────────────────────────────────────

export function buildSupportMessageEmail(input: {
  fullName: string | null;
  excerpt: string;
  supportUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.fullName?.trim() ? `שלום ${input.fullName.trim()},` : "שלום,";
  const subject = "הודעה חדשה מהתמיכה של Clever";
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">קיבלת הודעה חדשה מצוות התמיכה</h1>
    <p style="margin:0 0 12px;font-size:14px;padding:14px 16px;background:#f6f8fc;border-radius:10px;color:#334155;white-space:pre-wrap;">
      ${escapeHtml(input.excerpt)}
    </p>
    ${emailButton(input.supportUrl, "פתיחת צ'אט התמיכה")}
  `);
  const text = [greeting, "קיבלת הודעה חדשה מצוות התמיכה.", "", input.excerpt, "", `פתיחה: ${input.supportUrl}`].join("\n");
  return { subject, html, text };
}

// ── Inbound support message → admin/operator alert ────────────────────────

export function buildSupportInboundAdminEmail(input: {
  operatorName: string | null;
  senderName: string;
  excerpt: string;
  supportUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.operatorName?.trim() ? `שלום ${input.operatorName.trim()},` : "שלום,";
  const subject = `הודעת תמיכה חדשה מ־${input.senderName}`;
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">הודעת תמיכה חדשה</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      <strong>${escapeHtml(input.senderName)}</strong> שלח/ה הודעה חדשה לצוות התמיכה.
    </p>
    <p style="margin:0 0 12px;font-size:14px;padding:14px 16px;background:#f6f8fc;border-radius:10px;color:#334155;white-space:pre-wrap;">
      ${escapeHtml(input.excerpt)}
    </p>
    ${emailButton(input.supportUrl, "פתיחת פאנל התמיכה")}
  `);
  const text = [
    greeting,
    `${input.senderName} שלח/ה הודעה חדשה לצוות התמיכה.`,
    "",
    input.excerpt,
    "",
    `פתיחה: ${input.supportUrl}`,
  ].join("\n");
  return { subject, html, text };
}

// ── Match notification — candidate side (immediate) ───────────────────────

export function buildCandidateMatchEmail(input: {
  fullName: string | null;
  jobTitle: string;
  companyLabel: string;
  matchPercent: number;
  jobUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.fullName?.trim() ? `שלום ${input.fullName.trim()},` : "שלום,";
  const subject = `משרה חדשה בהתאמה של ${input.matchPercent}% — ${input.jobTitle}`;
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">${input.matchPercent}% התאמה למשרה חדשה</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      <strong style="color:#2146f5;">${escapeHtml(input.jobTitle)}</strong>
      ${input.companyLabel ? `ב־${escapeHtml(input.companyLabel)}` : ""}
    </p>
    ${emailButton(input.jobUrl, "צפייה במשרה")}
  `);
  const text = [
    greeting,
    `התאמה חדשה ${input.matchPercent}% למשרה: ${input.jobTitle}${input.companyLabel ? ` ב־${input.companyLabel}` : ""}.`,
    `צפייה: ${input.jobUrl}`,
  ].join("\n");
  return { subject, html, text };
}

// ── Match notification — employer side (immediate) ────────────────────────

export function buildEmployerMatchEmail(input: {
  employerName: string | null;
  candidateLabel: string;
  jobTitle: string;
  matchPercent: number;
  recommendationsUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.employerName?.trim() ? `שלום ${input.employerName.trim()},` : "שלום,";
  const subject = `מועמד חדש בהתאמה של ${input.matchPercent}% — ${input.jobTitle}`;
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">מועמד חדש בהתאמה גבוהה</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      <strong>${escapeHtml(input.candidateLabel)}</strong> נמצא בהתאמה של
      <strong style="color:#2146f5;">${input.matchPercent}%</strong> למשרה
      <strong>${escapeHtml(input.jobTitle)}</strong>.
    </p>
    ${emailButton(input.recommendationsUrl, "צפייה בהמלצות המערכת")}
  `);
  const text = [
    greeting,
    `${input.candidateLabel} — ${input.matchPercent}% התאמה למשרה ${input.jobTitle}.`,
    `המלצות מערכת: ${input.recommendationsUrl}`,
  ].join("\n");
  return { subject, html, text };
}

// ── Match digest (either role, batched) ───────────────────────────────────

export type DigestItem = { title: string; subtitle: string; href: string };

export function buildMatchDigestEmail(input: {
  fullName: string | null;
  role: "CANDIDATE" | "EMPLOYER";
  items: DigestItem[];
  homeUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.fullName?.trim() ? `שלום ${input.fullName.trim()},` : "שלום,";
  const subject =
    input.role === "CANDIDATE"
      ? `${input.items.length} משרות חדשות בהתאמה גבוהה`
      : `${input.items.length} מועמדים חדשים בהתאמה גבוהה`;
  const intro =
    input.role === "CANDIDATE"
      ? "אלו המשרות החדשות שהותאמו לך מאז העדכון האחרון:"
      : "אלו המועמדים החדשים שהותאמו למשרות שלך מאז העדכון האחרון:";

  const rows = input.items
    .slice(0, 20)
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #eef1f5;">
          <a href="${item.href}" style="color:#0f172a;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(item.title)}</a>
          <div style="margin-top:2px;font-size:12px;color:#64748b;">${escapeHtml(item.subtitle)}</div>
        </td>
      </tr>`,
    )
    .join("");

  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">${escapeHtml(subject)}</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">${escapeHtml(intro)}</p>
    <table style="width:100%;border-collapse:collapse;background:#fff;border:1px solid #eef1f5;border-radius:10px;overflow:hidden;">
      ${rows}
    </table>
    ${emailButton(input.homeUrl, input.role === "CANDIDATE" ? "מעבר לחיפוש משרות" : "מעבר לפאנל המעסיק")}
  `);

  const text = [
    greeting,
    subject + ".",
    intro,
    ...input.items.slice(0, 20).map((it) => `• ${it.title} — ${it.subtitle} (${it.href})`),
  ].join("\n");
  return { subject, html, text };
}

// ── Profile completion nudge (candidate) ──────────────────────────────────

export function buildProfileNudgeEmail(input: {
  fullName: string | null;
  profileUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.fullName?.trim() ? `שלום ${input.fullName.trim()},` : "שלום,";
  const subject = "השלימו את הפרופיל שלכם כדי לקבל התאמות מדויקות יותר";
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">חסרות לכם מספר פרטים בפרופיל</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      פרופיל מלא מקבל יותר התאמות והזדמנויות. ההשלמה לוקחת כמה דקות בלבד.
    </p>
    ${emailButton(input.profileUrl, "קח אותי לפרופיל")}
  `);
  const text = [
    greeting,
    "השלימו את הפרופיל כדי לקבל יותר התאמות.",
    `מעבר לפרופיל: ${input.profileUrl}`,
  ].join("\n");
  return { subject, html, text };
}

// ── Platform-wide free → paid switch announcement ─────────────────────────

export function buildDbPricingSwitchEmail(input: {
  fullName: string | null;
  switchAtLabel: string;
  billingUrl: string;
}): { subject: string; html: string; text: string } {
  const greeting = input.fullName?.trim() ? `שלום ${input.fullName.trim()},` : "שלום,";
  const subject = `מאגר המועמדים יעבור לתשלום בתאריך ${input.switchAtLabel}`;
  const html = emailLayout(`
    <p style="margin:0 0 12px;font-size:15px;color:#475569;">${greeting}</p>
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">מעבר מאגר המועמדים למודל בתשלום</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
      החל מ־<strong style="color:#2146f5;">${escapeHtml(input.switchAtLabel)}</strong>
      הגישה למאגר המועמדים תדרוש מנוי בתשלום. ניתן להפעיל מנוי כבר עכשיו דרך עמוד החיוב.
    </p>
    ${emailButton(input.billingUrl, "מעבר לעמוד החיוב")}
  `);
  const text = [
    greeting,
    `החל מ־${input.switchAtLabel} הגישה למאגר המועמדים תדרוש מנוי בתשלום.`,
    `חיוב: ${input.billingUrl}`,
  ].join("\n");
  return { subject, html, text };
}
