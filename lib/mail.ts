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
//
// Every builder returns { subject, html, text }. Bodies are assembled from
// the block helpers below and wrapped in `emailLayout`, so the look lives
// in one place. Before editing, know that:
//
//  - Markup is table-based with inline styles. Gmail drops most <style>
//    rules and Outlook desktop renders with Word, so the <style> block in
//    the head is only a mobile enhancement — nothing depends on it.
//  - `text` doubles as the WhatsApp message body (lib/notifications.ts),
//    so it must open with the "שלום <name>," greeting and end with the link.
//  - Copy voice: candidates are addressed with forms that are written the
//    same for every gender (שלך, אותך, ביקשת), employers in the plural as a
//    company, and calls to action are plural imperatives (לחצו, השלימו).
//    Avoid gendered verbs about third parties ("הגיש/ה") — rephrase instead.

export type EmailContent = { subject: string; html: string; text: string };

// Brand colours come from the logo (public/images/logo-black.svg).
const C = {
  brand: "#1F4CEF",
  ink: "#0A0C23",
  body: "#3D4257",
  muted: "#6B7085",
  faint: "#9A9FB2",
  border: "#E6E8F0",
  panel: "#F6F7FB",
  page: "#F1F3F8",
} as const;

const TONES = {
  brand: { fg: "#1F4CEF", bg: "#EBF0FE" },
  success: { fg: "#0B7A44", bg: "#E5F6ED" },
  warning: { fg: "#9A5B00", bg: "#FFF3DD" },
  danger: { fg: "#B42318", bg: "#FDECEC" },
} as const;
type Tone = keyof typeof TONES;

const FONT = "Arial,'Segoe UI',Helvetica,sans-serif";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escape user text and keep its line breaks. */
function multiline(value: string): string {
  return escapeHtml(value.trim()).replace(/\r?\n/g, "<br />");
}

function greetingLine(name: string | null | undefined): string {
  const clean = name?.trim();
  return clean ? `שלום ${clean},` : "שלום,";
}

function formatIls(amount: number): string {
  return `₪${amount.toLocaleString("he-IL")}`;
}

/** "היום" / "מחר" / "בעוד יומיים" / "בעוד 5 ימים". */
function inDays(days: number): string {
  if (days <= 0) return "היום";
  if (days === 1) return "מחר";
  if (days === 2) return "בעוד יומיים";
  return `בעוד ${days} ימים`;
}

function notificationSettingsUrl(role: "CANDIDATE" | "EMPLOYER"): string {
  return appUrl(
    role === "CANDIDATE" ? "/dashboard/candidate/notifications" : "/dashboard/employer/notifications",
  );
}

// ── Block helpers ─────────────────────────────────────────────────────────
// Each takes plain text (escaped here) unless its parameter is named `html`.

function strong(text: string): string {
  return `<strong style="color:${C.ink};font-weight:700;">${escapeHtml(text)}</strong>`;
}

function eyebrow(label: string, tone: Tone = "brand"): string {
  const t = TONES[tone];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;">
    <tr><td bgcolor="${t.bg}" style="padding:6px 12px;border-radius:999px;background:${t.bg};color:${t.fg};font-family:${FONT};font-size:12px;font-weight:700;line-height:16px;">${escapeHtml(label)}</td></tr>
  </table>`;
}

function heading(text: string): string {
  return `<h1 class="h1" style="margin:0 0 20px;font-family:${FONT};font-size:26px;line-height:1.3;font-weight:700;color:${C.ink};">${escapeHtml(text)}</h1>`;
}

function greeting(text: string): string {
  return `<p style="margin:0 0 12px;font-family:${FONT};font-size:16px;line-height:1.7;color:${C.ink};font-weight:700;">${escapeHtml(text)}</p>`;
}

function paragraph(html: string): string {
  return `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.7;color:${C.body};">${html}</p>`;
}

function smallNote(html: string): string {
  return `<p style="margin:20px 0 0;font-family:${FONT};font-size:14px;line-height:1.6;color:${C.muted};">${html}</p>`;
}

function link(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" target="_blank" style="color:${C.brand};font-weight:700;text-decoration:underline;">${escapeHtml(label)}</a>`;
}

/**
 * Table-based "bulletproof" button: the coloured cell still paints in
 * Outlook, which ignores padding and background on a bare <a>.
 */
function button(href: string, label: string): string {
  return `<table role="presentation" class="btn" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 4px;">
    <tr><td align="center" bgcolor="${C.brand}" style="border-radius:10px;background:${C.brand};">
      <a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:15px 32px;font-family:${FONT};font-size:16px;font-weight:700;line-height:20px;color:#ffffff;text-decoration:none;border-radius:10px;">${escapeHtml(label)}</a>
    </td></tr>
  </table>`;
}

/** A job or candidate the email is about, with an optional score badge. */
function highlightCard(input: {
  title: string;
  subtitle?: string | null;
  badge?: { value: string; caption: string; tone?: Tone } | null;
}): string {
  const subtitle = input.subtitle
    ? `<div style="margin-top:4px;font-family:${FONT};font-size:14px;line-height:1.5;color:${C.muted};">${escapeHtml(input.subtitle)}</div>`
    : "";
  const t = TONES[input.badge?.tone ?? "brand"];
  const badge = input.badge
    ? `<td align="left" valign="middle" width="84" style="padding:16px 16px 16px 20px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="left"><tr>
          <td align="center" bgcolor="${t.bg}" style="padding:8px 12px;border-radius:10px;background:${t.bg};font-family:${FONT};text-align:center;">
            <div dir="ltr" style="font-size:20px;line-height:24px;font-weight:700;color:${t.fg};">${escapeHtml(input.badge.value)}</div>
            <div style="font-size:11px;line-height:14px;font-weight:700;color:${t.fg};">${escapeHtml(input.badge.caption)}</div>
          </td>
        </tr></table>
      </td>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0;border:1px solid ${C.border};border-radius:12px;background:${C.panel};">
    <tr>
      <td valign="middle" style="padding:18px 20px;">
        <div style="font-family:${FONT};font-size:17px;line-height:1.4;font-weight:700;color:${C.ink};">${escapeHtml(input.title)}</div>
        ${subtitle}
      </td>
      ${badge}
    </tr>
  </table>`;
}

/** Label / value rows, e.g. a receipt. Values are pre-escaped html. */
function detailsTable(rows: Array<{ label: string; html: string }>): string {
  const body = rows
    .map((row, i) => {
      const divider = i === 0 ? "" : `border-top:1px solid ${C.border};`;
      return `<tr>
        <td style="padding:14px 20px;${divider}font-family:${FONT};font-size:14px;line-height:1.5;color:${C.muted};">${escapeHtml(row.label)}</td>
        <td align="left" style="padding:14px 20px;${divider}font-family:${FONT};font-size:15px;line-height:1.5;font-weight:700;color:${C.ink};text-align:left;">${row.html}</td>
      </tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0;border:1px solid ${C.border};border-radius:12px;">${body}</table>`;
}

/** A message someone wrote (employer note, support reply). */
function quote(text: string, label?: string): string {
  const caption = label
    ? `<div style="margin:0 0 6px;font-family:${FONT};font-size:12px;line-height:1.5;font-weight:700;color:${C.muted};">${escapeHtml(label)}</div>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 8px;">
    <tr><td bgcolor="${C.panel}" style="padding:16px 20px;background:${C.panel};border-right:3px solid ${C.brand};border-radius:10px;">
      ${caption}
      <div style="font-family:${FONT};font-size:15px;line-height:1.7;color:${C.body};">${multiline(text)}</div>
    </td></tr>
  </table>`;
}

/** Numbered "what to do next" list. */
function steps(items: Array<{ title: string; detail: string }>): string {
  const rows = items
    .map(
      (item, i) => `<tr>
        <td width="32" valign="top" style="padding:0 0 16px;">
          <div style="width:28px;height:28px;border-radius:999px;background:${TONES.brand.bg};color:${C.brand};font-family:${FONT};font-size:14px;font-weight:700;line-height:28px;text-align:center;">${i + 1}</div>
        </td>
        <td valign="top" style="padding:3px 12px 16px 0;font-family:${FONT};font-size:15px;line-height:1.6;color:${C.body};">
          <strong style="color:${C.ink};">${escapeHtml(item.title)}</strong><br />${escapeHtml(item.detail)}
        </td>
      </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;">${rows}</table>`;
}

// ── Shared email layout ───────────────────────────────────────────────────

// The "clever." wordmark is live text rather than an image: Gmail and
// Outlook don't render SVG, there's no hosted PNG of the logo, and text
// can't be blocked by "load images" settings. Swap for an <img> if a
// hosted PNG logo is ever added.
function wordmark(): string {
  return `<a href="${escapeHtml(appUrl("/"))}" target="_blank" dir="ltr" style="font-family:${FONT};font-size:30px;line-height:36px;font-weight:700;letter-spacing:-1px;color:${C.ink};text-decoration:none;">clever<span style="color:${C.brand};">.</span></a>`;
}

function emailLayout(input: {
  subject: string;
  /** Inbox preview line shown next to the subject. */
  preheader: string;
  body: string;
  /** Adds a "manage notifications" link; omit for transactional mail. */
  settingsUrl?: string | null;
  /** Why the recipient got this email. */
  reason?: string;
}): string {
  const reason = input.reason ?? "קיבלת את המייל הזה כי יש לך חשבון ב־Clever.";
  const settings = input.settingsUrl
    ? ` <a href="${escapeHtml(input.settingsUrl)}" target="_blank" style="color:${C.muted};text-decoration:underline;">לניהול ההתראות</a>`
    : "";
  // Zero-width padding stops clients from pulling body text into the
  // preview after the preheader runs out.
  const previewPad = "&#8204;&nbsp;".repeat(80);

  return `<!doctype html>
<html dir="rtl" lang="he" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta http-equiv="X-UA-Compatible" content="IE=edge" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>${escapeHtml(input.subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
  a { color:${C.brand}; }
  @media (max-width:620px) {
    .outer { padding:20px 12px !important; }
    .card { padding:32px 22px 28px !important; }
    .h1 { font-size:23px !important; }
    .btn, .btn td, .btn a { display:block !important; width:100% !important; box-sizing:border-box; text-align:center !important; }
  }
</style>
</head>
<body dir="rtl" style="margin:0;padding:0;background:${C.page};">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.page};">${escapeHtml(input.preheader)}${previewPad}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page};">
    <tr><td align="center" class="outer" style="padding:40px 16px;">
      <!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding:0 0 24px;">${wordmark()}</td></tr>
        <tr><td bgcolor="#ffffff" style="background:#ffffff;border:1px solid ${C.border};border-radius:16px;overflow:hidden;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr><td height="4" bgcolor="${C.brand}" style="height:4px;line-height:4px;font-size:0;background:${C.brand};">&nbsp;</td></tr>
            <tr><td class="card" dir="rtl" align="right" style="padding:40px 44px 36px;text-align:right;font-family:${FONT};color:${C.body};">
              ${input.body}
            </td></tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:28px 24px 0;font-family:${FONT};font-size:12px;line-height:1.8;color:${C.faint};text-align:center;">
          ${escapeHtml(reason)}${settings}<br />
          זהו מייל אוטומטי, אין להשיב לכתובת זו.<br />
          <span dir="ltr">© ${new Date().getFullYear()} Clever</span>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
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
}): EmailContent {
  const blocks = input.body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  const hasAction = Boolean(input.actionUrl && input.actionLabel);

  const html = emailLayout({
    subject: input.subject,
    preheader: (blocks[1] ?? blocks[0] ?? "").replace(/\s+/g, " ").slice(0, 110),
    body:
      blocks.map((block) => paragraph(multiline(block))).join("") +
      (hasAction ? button(input.actionUrl!, input.actionLabel!) : ""),
  });

  // Keep the link in the plain-text version too — it's what WhatsApp sends.
  const text = hasAction
    ? `${input.body.trim()}\n\n${input.actionLabel}: ${input.actionUrl}`
    : input.body;

  return { subject: input.subject, html, text };
}

// ── Invite to apply (candidate) ───────────────────────────────────────────

export function buildInviteEmail(input: {
  candidateName: string | null;
  jobTitle: string;
  employerName: string;
  note: string | null;
  applyUrl: string;
}): EmailContent {
  const hello = greetingLine(input.candidateName);
  const note = input.note?.trim() || null;
  const subject = `${input.employerName} מזמינים אותך להגיש מועמדות — ${input.jobTitle}`;

  const html = emailLayout({
    subject,
    preheader: `${input.employerName} חושבים שהפרופיל שלך מתאים למשרה ${input.jobTitle}.`,
    settingsUrl: notificationSettingsUrl("CANDIDATE"),
    body: [
      eyebrow("הזמנה אישית"),
      heading(`${input.employerName} מזמינים אותך להגיש מועמדות`),
      greeting(hello),
      paragraph(
        `הפרופיל שלך תפס את העין של ${strong(input.employerName)}, והם חושבים שיש לך מה להציע למשרה הזו:`,
      ),
      highlightCard({ title: input.jobTitle, subtitle: input.employerName }),
      note ? quote(note, `הודעה מ־${input.employerName}`) : "",
      button(input.applyUrl, "לצפייה במשרה ולהגשת מועמדות"),
    ].join(""),
  });

  const text = [
    hello,
    `${input.employerName} מזמינים אותך להגיש מועמדות למשרה ${input.jobTitle}.`,
    note ? `הודעה מ־${input.employerName}:\n${note}` : "",
    `לצפייה במשרה ולהגשת מועמדות: ${input.applyUrl}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject, html, text };
}

// ── Welcome email ─────────────────────────────────────────────────────────

export function buildWelcomeEmail(input: {
  fullName: string | null;
  role: "CANDIDATE" | "EMPLOYER";
  loginUrl: string;
}): EmailContent {
  const hello = greetingLine(input.fullName);
  const isEmployer = input.role === "EMPLOYER";
  const subject = isEmployer
    ? "ברוכים הבאים ל־Clever — הגיוס הבא שלכם מתחיל כאן"
    : "ברוכים הבאים ל־Clever — משרת המכירות הבאה שלך מתחילה כאן";

  const intro = isEmployer
    ? "שמחים שהצטרפתם. Clever מחברת בין חברות לאנשי המכירות שמתאימים להן. כדי להתחיל לקבל מועמדים, נשארו רק כמה צעדים:"
    : "שמחים שהצטרפת. Clever מחברת בין אנשי מכירות למשרות שמתאימות להם. כדי להתחיל לקבל התאמות, נשארו רק כמה צעדים:";

  const nextSteps = isEmployer
    ? [
        { title: "השלימו את פרופיל החברה", detail: "כמה פרטים על החברה עוזרים למועמדים להכיר אתכם." },
        { title: "פרסמו משרה ראשונה", detail: "הגדירו את הדרישות, והמערכת תתחיל לחפש מועמדים מתאימים." },
        { title: "קבלו מועמדים מותאמים", detail: "מועמדויות והמלצות יגיעו ישירות אליכם." },
      ]
    : [
        { title: "השלימו את הפרופיל", detail: "פרופיל מלא מקבל התאמות מדויקות יותר." },
        { title: "מלאו את הקריטריונים למשרה", detail: "כך נציג לך רק משרות רלוונטיות." },
        { title: "קבלו התאמות והזמנות", detail: "משרות מתאימות והזמנות ממעסיקים יגיעו אליך ישירות." },
      ];

  const html = emailLayout({
    subject,
    preheader: isEmployer
      ? "שלושה צעדים קצרים, ואתם מתחילים לקבל מועמדים מותאמים."
      : "שלושה צעדים קצרים, ואפשר להתחיל לקבל התאמות.",
    settingsUrl: notificationSettingsUrl(input.role),
    body: [
      heading("ברוכים הבאים ל־Clever"),
      greeting(hello),
      paragraph(escapeHtml(intro)),
      steps(nextSteps),
      button(input.loginUrl, "כניסה לחשבון"),
    ].join(""),
  });

  const text = [
    hello,
    "ברוכים הבאים ל־Clever!",
    intro,
    nextSteps.map((step, i) => `${i + 1}. ${step.title} — ${step.detail}`).join("\n"),
    `כניסה לחשבון: ${input.loginUrl}`,
  ].join("\n\n");

  return { subject, html, text };
}

// ── Password-reset request email ──────────────────────────────────────────
//
// The hosted recovery flow (Supabase) sends its own reset email when
// `resetPasswordForEmail` is called. This template is for cases where we
// want to send a custom reset link ourselves — kept here so all email
// templates stay in one place.

export function buildPasswordResetEmail(input: {
  resetUrl: string;
}): EmailContent {
  const subject = "איפוס הסיסמה שלך ב־Clever";
  const html = emailLayout({
    subject,
    preheader: "לחצו על הקישור כדי לבחור סיסמה חדשה. הקישור בתוקף ל־60 דקות.",
    reason: "קיבלת את המייל הזה כי התבקש איפוס סיסמה לחשבון שלך ב־Clever.",
    body: [
      heading("איפוס סיסמה"),
      paragraph("קיבלנו בקשה לאפס את הסיסמה לחשבון שלך. כדי לבחור סיסמה חדשה, לחצו על הכפתור:"),
      button(input.resetUrl, "בחירת סיסמה חדשה"),
      smallNote(
        `הקישור בתוקף ל־60 דקות. לא ביקשת לאפס את הסיסמה? אפשר להתעלם מהמייל — הסיסמה שלך לא תשתנה.`,
      ),
      smallNote(
        `הכפתור לא עובד? העתיקו את הקישור לדפדפן:<br /><a href="${escapeHtml(input.resetUrl)}" target="_blank" dir="ltr" style="color:${C.brand};word-break:break-all;">${escapeHtml(input.resetUrl)}</a>`,
      ),
    ].join(""),
  });
  const text = [
    "שלום,",
    "קיבלנו בקשה לאפס את הסיסמה לחשבון שלך ב־Clever.",
    `לבחירת סיסמה חדשה (הקישור בתוקף ל־60 דקות): ${input.resetUrl}`,
    "לא ביקשת לאפס את הסיסמה? אפשר להתעלם מהמייל — הסיסמה שלך לא תשתנה.",
  ].join("\n\n");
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
}): EmailContent {
  const hello = greetingLine(input.fullName);
  const typeLabel = input.orderType === "CREDITS" ? "קרדיטים למשרות" : "מנוי למאגר המועמדים";
  const subject = `התשלום התקבל — ${typeLabel}`;
  const amount = formatIls(input.amountIls);

  const html = emailLayout({
    subject,
    preheader: `קיבלנו את התשלום על ${input.packageLabel} (${amount}). תודה!`,
    reason: "קיבלת את המייל הזה כאישור על רכישה בחשבון שלך ב־Clever.",
    body: [
      eyebrow("התשלום התקבל", "success"),
      heading("תודה, הרכישה הושלמה"),
      greeting(hello),
      paragraph("התשלום עבר בהצלחה והחבילה כבר זמינה בחשבון שלכם. אלה פרטי הרכישה:"),
      detailsTable([
        { label: "סוג", html: escapeHtml(typeLabel) },
        { label: "חבילה", html: escapeHtml(input.packageLabel) },
        {
          label: "מספר הזמנה",
          html: `<span dir="ltr" style="font-family:Consolas,Menlo,monospace;font-size:13px;font-weight:400;word-break:break-all;">${escapeHtml(input.orderId)}</span>`,
        },
        { label: "סכום ששולם", html: `<span dir="ltr" style="font-size:18px;">${escapeHtml(amount)}</span>` },
      ]),
      button(input.billingUrl, "לעמוד החיוב"),
      input.invoiceUrl ? smallNote(`החשבונית מחכה לכם כאן: ${link(input.invoiceUrl, "להורדת החשבונית")}`) : "",
    ].join(""),
  });

  const text = [
    hello,
    "תודה, הרכישה ב־Clever הושלמה.",
    [
      `סוג: ${typeLabel}`,
      `חבילה: ${input.packageLabel}`,
      `מספר הזמנה: ${input.orderId}`,
      `סכום ששולם: ${amount}`,
    ].join("\n"),
    input.invoiceUrl ? `להורדת החשבונית: ${input.invoiceUrl}` : "",
    `לעמוד החיוב: ${input.billingUrl}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject, html, text };
}

// ── Subscription expiry reminder ──────────────────────────────────────────

export function buildSubscriptionExpiryEmail(input: {
  fullName: string | null;
  daysRemaining: number;
  expiresAtLabel: string;
  renewUrl: string;
}): EmailContent {
  const hello = greetingLine(input.fullName);
  const expired = input.daysRemaining <= 0;
  const when = inDays(input.daysRemaining);
  const subject = expired
    ? "המנוי שלכם למאגר המועמדים הסתיים היום"
    : `המנוי שלכם למאגר המועמדים מסתיים ${when}`;
  const message = expired
    ? "המנוי שלכם למאגר המועמדים הסתיים היום. כדי להמשיך לחפש מועמדים במאגר, חדשו את המנוי."
    : `כדי שהגישה למאגר המועמדים לא תיפסק, חדשו את המנוי עד ${input.expiresAtLabel}.`;

  const html = emailLayout({
    subject,
    preheader: message,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      eyebrow(expired ? "המנוי הסתיים" : "תזכורת חידוש", expired ? "danger" : "warning"),
      heading(expired ? "המנוי שלכם הסתיים" : `המנוי שלכם מסתיים ${when}`),
      greeting(hello),
      paragraph(escapeHtml(message)),
      detailsTable([
        { label: "מנוי", html: "מאגר המועמדים" },
        { label: expired ? "הסתיים בתאריך" : "תאריך סיום", html: escapeHtml(input.expiresAtLabel) },
      ]),
      button(input.renewUrl, "לחידוש המנוי"),
    ].join(""),
  });

  const text = [hello, message, `לחידוש המנוי: ${input.renewUrl}`].join("\n\n");

  return { subject, html, text };
}

// ── New application received (employer) ───────────────────────────────────

export function buildNewApplicationEmail(input: {
  employerName: string | null;
  jobTitle: string;
  candidateName: string;
  matchPercent: number | null;
  candidatesUrl: string;
}): EmailContent {
  const hello = greetingLine(input.employerName);
  const subject = `מועמדות חדשה מ־${input.candidateName} — ${input.jobTitle}`;
  const matchText = input.matchPercent != null ? ` (${input.matchPercent}% התאמה)` : "";

  const html = emailLayout({
    subject,
    preheader: `מועמדות חדשה מ־${input.candidateName} למשרה ${input.jobTitle}${matchText}.`,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      eyebrow("מועמדות חדשה"),
      heading("התקבלה מועמדות חדשה"),
      greeting(hello),
      paragraph(`יש לכם מועמדות חדשה למשרה ${strong(input.jobTitle)}:`),
      highlightCard({
        title: input.candidateName,
        subtitle: `הגשה למשרה: ${input.jobTitle}`,
        badge:
          input.matchPercent != null
            ? { value: `${input.matchPercent}%`, caption: "התאמה" }
            : null,
      }),
      button(input.candidatesUrl, "לצפייה במועמדות"),
    ].join(""),
  });

  const text = [
    hello,
    `התקבלה מועמדות חדשה מ־${input.candidateName} למשרה ${input.jobTitle}${matchText}.`,
    `לצפייה במועמדות: ${input.candidatesUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}

// ── Candidate applied from invite (employer) ──────────────────────────────

export function buildApplicationFromInviteEmail(input: {
  employerName: string | null;
  jobTitle: string;
  candidateName: string;
  candidatesUrl: string;
}): EmailContent {
  const hello = greetingLine(input.employerName);
  const subject = `ההזמנה שלכם נענתה: ${input.candidateName} — ${input.jobTitle}`;

  const html = emailLayout({
    subject,
    preheader: `התקבלה מועמדות מ־${input.candidateName} בעקבות ההזמנה ששלחתם.`,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      eyebrow("ההזמנה נענתה", "success"),
      heading("ההזמנה שלכם נענתה"),
      greeting(hello),
      paragraph(
        `התקבלה מועמדות מ־${strong(input.candidateName)} למשרה ${strong(input.jobTitle)}, בעקבות ההזמנה ששלחתם.`,
      ),
      highlightCard({ title: input.candidateName, subtitle: `הגשה למשרה: ${input.jobTitle}` }),
      button(input.candidatesUrl, "לצפייה במועמדות"),
    ].join(""),
  });

  const text = [
    hello,
    `התקבלה מועמדות מ־${input.candidateName} למשרה ${input.jobTitle}, בעקבות ההזמנה ששלחתם.`,
    `לצפייה במועמדות: ${input.candidatesUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}

// ── Job posting expiring (T-3 / T-1) — employer ───────────────────────────

export function buildJobExpiringEmail(input: {
  employerName: string | null;
  jobTitle: string;
  daysRemaining: number;
  billingUrl: string;
  renewUrl: string;
}): EmailContent {
  const hello = greetingLine(input.employerName);
  const when = inDays(input.daysRemaining);
  const subject = `פרסום המשרה "${input.jobTitle}" מסתיים ${when}`;

  const html = emailLayout({
    subject,
    preheader: `חדשו את הפרסום כדי להמשיך לקבל מועמדויות למשרה ${input.jobTitle}.`,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      eyebrow("תזכורת", "warning"),
      heading(`פרסום המשרה מסתיים ${when}`),
      greeting(hello),
      paragraph(
        `פרסום המשרה ${strong(input.jobTitle)} מסתיים ${escapeHtml(when)}. כדי להמשיך לקבל מועמדויות, חדשו את הפרסום.`,
      ),
      highlightCard({
        title: input.jobTitle,
        subtitle: `הפרסום מסתיים ${when}`,
        badge:
          input.daysRemaining > 0
            ? { value: String(input.daysRemaining), caption: input.daysRemaining === 1 ? "יום" : "ימים", tone: "warning" }
            : null,
      }),
      button(input.renewUrl, "לחידוש המשרה"),
      smallNote(`נגמרו הקרדיטים? ${link(input.billingUrl, "לרכישת חבילה בעמוד החיוב")}`),
    ].join(""),
  });

  const text = [
    hello,
    `פרסום המשרה "${input.jobTitle}" מסתיים ${when}. כדי להמשיך לקבל מועמדויות, חדשו את הפרסום.`,
    `לרכישת חבילה: ${input.billingUrl}`,
    `לחידוש המשרה: ${input.renewUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}

// ── Payment failed (employer) ─────────────────────────────────────────────

export function buildPaymentFailedEmail(input: {
  employerName: string | null;
  amountIls: number | null;
  billingUrl: string;
}): EmailContent {
  const hello = greetingLine(input.employerName);
  const subject = "התשלום לא עבר — נדרש עדכון אמצעי תשלום";

  const html = emailLayout({
    subject,
    preheader: "עדכנו את אמצעי התשלום כדי שהשירות ימשיך לפעול ללא הפרעה.",
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      eyebrow("נדרשת פעולה", "danger"),
      heading("לא הצלחנו לחייב את אמצעי התשלום"),
      greeting(hello),
      paragraph(
        "ניסיון החיוב האחרון לא עבר. כדי שהשירות ימשיך לפעול ללא הפרעה, עדכנו את אמצעי התשלום בעמוד החיוב.",
      ),
      input.amountIls != null
        ? detailsTable([
            { label: "סכום החיוב", html: `<span dir="ltr">${escapeHtml(formatIls(input.amountIls))}</span>` },
          ])
        : "",
      button(input.billingUrl, "לעדכון אמצעי התשלום"),
      smallNote("סיבות נפוצות: כרטיס שתוקפו פג, חריגה ממסגרת האשראי או חסימה מצד חברת האשראי."),
    ].join(""),
  });

  const text = [
    hello,
    "ניסיון החיוב האחרון לא עבר. כדי שהשירות ימשיך לפעול ללא הפרעה, עדכנו את אמצעי התשלום.",
    input.amountIls != null ? `סכום החיוב: ${formatIls(input.amountIls)}` : "",
    `לעדכון אמצעי התשלום: ${input.billingUrl}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { subject, html, text };
}

// ── Support chat reply (both roles) ───────────────────────────────────────

export function buildSupportMessageEmail(input: {
  fullName: string | null;
  excerpt: string;
  supportUrl: string;
}): EmailContent {
  const hello = greetingLine(input.fullName);
  const subject = "תשובה חדשה מצוות התמיכה של Clever";

  const html = emailLayout({
    subject,
    preheader: input.excerpt.replace(/\s+/g, " ").trim().slice(0, 110),
    body: [
      eyebrow("תמיכה"),
      heading("יש לך הודעה חדשה מצוות התמיכה"),
      greeting(hello),
      quote(input.excerpt, "צוות Clever כתב:"),
      button(input.supportUrl, "לצפייה ולמענה"),
      smallNote("את התשובה שלך אפשר לכתוב בצ'אט התמיכה במערכת — תשובות למייל הזה לא מגיעות אלינו."),
    ].join(""),
  });

  const text = [
    hello,
    "יש לך הודעה חדשה מצוות התמיכה של Clever:",
    input.excerpt.trim(),
    `לצפייה ולמענה: ${input.supportUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}

// ── Inbound support message → admin/operator alert ────────────────────────

export function buildSupportInboundAdminEmail(input: {
  operatorName: string | null;
  senderName: string;
  excerpt: string;
  supportUrl: string;
}): EmailContent {
  const hello = greetingLine(input.operatorName);
  const subject = `הודעת תמיכה חדשה מ־${input.senderName}`;

  const html = emailLayout({
    subject,
    preheader: input.excerpt.replace(/\s+/g, " ").trim().slice(0, 110),
    reason: "קיבלת את המייל הזה כחלק מצוות התמיכה של Clever.",
    body: [
      eyebrow("תמיכה"),
      heading("הודעת תמיכה חדשה"),
      greeting(hello),
      paragraph(`התקבלה הודעה חדשה מ־${strong(input.senderName)}:`),
      quote(input.excerpt, input.senderName),
      button(input.supportUrl, "למענה בפאנל התמיכה"),
    ].join(""),
  });

  const text = [
    hello,
    `התקבלה הודעת תמיכה חדשה מ־${input.senderName}:`,
    input.excerpt.trim(),
    `למענה בפאנל התמיכה: ${input.supportUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}

// ── Match notification — candidate side (immediate) ───────────────────────

export function buildCandidateMatchEmail(input: {
  fullName: string | null;
  jobTitle: string;
  companyLabel: string;
  matchPercent: number;
  jobUrl: string;
}): EmailContent {
  const hello = greetingLine(input.fullName);
  const at = input.companyLabel ? ` ב־${input.companyLabel}` : "";
  const subject = `משרה חדשה בהתאמה של ${input.matchPercent}% — ${input.jobTitle}`;

  const html = emailLayout({
    subject,
    preheader: `${input.jobTitle}${at} מתאימה לפרופיל שלך ב־${input.matchPercent}%.`,
    settingsUrl: notificationSettingsUrl("CANDIDATE"),
    body: [
      eyebrow("התאמה חדשה"),
      heading("מצאנו משרה שמתאימה לך"),
      greeting(hello),
      paragraph("פורסמה משרה חדשה שתואמת את הפרופיל שלך:"),
      highlightCard({
        title: input.jobTitle,
        subtitle: input.companyLabel || null,
        badge: { value: `${input.matchPercent}%`, caption: "התאמה" },
      }),
      button(input.jobUrl, "לצפייה במשרה"),
    ].join(""),
  });

  const text = [
    hello,
    `מצאנו משרה חדשה שמתאימה לך ב־${input.matchPercent}%: ${input.jobTitle}${at}.`,
    `לצפייה במשרה: ${input.jobUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}

// ── Match notification — employer side (immediate) ────────────────────────

export function buildEmployerMatchEmail(input: {
  employerName: string | null;
  candidateLabel: string;
  jobTitle: string;
  matchPercent: number;
  recommendationsUrl: string;
}): EmailContent {
  const hello = greetingLine(input.employerName);
  const subject = `מועמד חדש בהתאמה של ${input.matchPercent}% — ${input.jobTitle}`;

  const html = emailLayout({
    subject,
    preheader: `${input.candidateLabel} תואם ב־${input.matchPercent}% את המשרה ${input.jobTitle}.`,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      eyebrow("התאמה חדשה"),
      heading("מצאנו מועמד בהתאמה גבוהה"),
      greeting(hello),
      paragraph(`פרופיל חדש במאגר תואם את הדרישות של המשרה ${strong(input.jobTitle)}:`),
      highlightCard({
        title: input.candidateLabel,
        subtitle: `למשרה: ${input.jobTitle}`,
        badge: { value: `${input.matchPercent}%`, caption: "התאמה" },
      }),
      button(input.recommendationsUrl, "לצפייה בהמלצות"),
    ].join(""),
  });

  const text = [
    hello,
    `מצאנו מועמד בהתאמה של ${input.matchPercent}% למשרה ${input.jobTitle}: ${input.candidateLabel}.`,
    `לצפייה בהמלצות: ${input.recommendationsUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}

// ── Match digest (either role, batched) ───────────────────────────────────

export type DigestItem = { title: string; subtitle: string; href: string };

const DIGEST_LIMIT = 20;

export function buildMatchDigestEmail(input: {
  fullName: string | null;
  role: "CANDIDATE" | "EMPLOYER";
  items: DigestItem[];
  homeUrl: string;
}): EmailContent {
  const hello = greetingLine(input.fullName);
  const isCandidate = input.role === "CANDIDATE";
  const count = input.items.length;
  const subject = isCandidate
    ? count === 1
      ? "משרה חדשה בהתאמה גבוהה"
      : `${count} משרות חדשות בהתאמה גבוהה`
    : count === 1
      ? "מועמד חדש בהתאמה גבוהה"
      : `${count} מועמדים חדשים בהתאמה גבוהה`;
  const intro = isCandidate
    ? "אלה המשרות שהותאמו לך מאז העדכון האחרון:"
    : "אלה המועמדים שהותאמו למשרות שלכם מאז העדכון האחרון:";
  const ctaLabel = isCandidate ? "לכל המשרות" : "לכל המועמדים";

  const shown = input.items.slice(0, DIGEST_LIMIT);
  const hidden = count - shown.length;

  const rows = shown
    .map((item, i) => {
      const divider = i === 0 ? "" : `border-top:1px solid ${C.border};`;
      const href = escapeHtml(item.href);
      return `<tr>
        <td style="padding:14px 20px;${divider}">
          <a href="${href}" target="_blank" style="font-family:${FONT};font-size:15px;line-height:1.4;font-weight:700;color:${C.ink};text-decoration:none;">${escapeHtml(item.title)}</a>
          <div style="margin-top:3px;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.muted};">${escapeHtml(item.subtitle)}</div>
        </td>
        <td align="left" valign="middle" width="36" style="padding:14px 16px;${divider}">
          <a href="${href}" target="_blank" style="font-family:${FONT};font-size:18px;font-weight:700;color:${C.brand};text-decoration:none;">&larr;</a>
        </td>
      </tr>`;
    })
    .join("");

  const html = emailLayout({
    subject,
    preheader: shown
      .slice(0, 3)
      .map((item) => item.title)
      .join(" · "),
    settingsUrl: notificationSettingsUrl(input.role),
    body: [
      eyebrow("סיכום התאמות"),
      heading(subject),
      greeting(hello),
      paragraph(escapeHtml(intro)),
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0;border:1px solid ${C.border};border-radius:12px;">${rows}</table>`,
      hidden > 0 ? smallNote(`ועוד ${hidden} התאמות נוספות מחכות לך במערכת.`) : "",
      button(input.homeUrl, ctaLabel),
    ].join(""),
  });

  const text = [
    hello,
    `${subject}. ${intro}`,
    shown.map((it) => `• ${it.title} — ${it.subtitle}\n${it.href}`).join("\n"),
    hidden > 0 ? `ועוד ${hidden} התאמות נוספות במערכת.` : "",
    `${ctaLabel}: ${input.homeUrl}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { subject, html, text };
}

// ── Profile completion nudge (candidate) ──────────────────────────────────

export function buildProfileNudgeEmail(input: {
  fullName: string | null;
  profileUrl: string;
}): EmailContent {
  const hello = greetingLine(input.fullName);
  const subject = "עוד כמה פרטים, והפרופיל שלך מוכן";

  const html = emailLayout({
    subject,
    preheader: "פרופיל מלא מקבל התאמות מדויקות יותר. ההשלמה לוקחת כמה דקות.",
    settingsUrl: notificationSettingsUrl("CANDIDATE"),
    body: [
      heading("עוד כמה פרטים, והפרופיל שלך מוכן"),
      greeting(hello),
      paragraph(
        "חסרים עדיין כמה פרטים בפרופיל שלך. פרופיל מלא עוזר לנו להתאים לך משרות מדויקות יותר, ומגדיל את הסיכוי שמעסיקים ימצאו אותך.",
      ),
      paragraph("ההשלמה לוקחת כמה דקות בלבד."),
      button(input.profileUrl, "להשלמת הפרופיל"),
    ].join(""),
  });

  const text = [
    hello,
    "חסרים עדיין כמה פרטים בפרופיל שלך. פרופיל מלא מקבל התאמות מדויקות יותר, וההשלמה לוקחת כמה דקות בלבד.",
    `להשלמת הפרופיל: ${input.profileUrl}`,
  ].join("\n\n");
  return { subject, html, text };
}

// ── Platform-wide free → paid switch announcement ─────────────────────────

export function buildDbPricingSwitchEmail(input: {
  fullName: string | null;
  switchAtLabel: string;
  billingUrl: string;
}): EmailContent {
  const hello = greetingLine(input.fullName);
  const subject = `עדכון חשוב: מאגר המועמדים עובר למנוי החל מ־${input.switchAtLabel}`;
  const message = `החל מ־${input.switchAtLabel}, הגישה למאגר המועמדים תהיה זמינה למנויים בלבד. כדי להמשיך לחפש מועמדים במאגר בלי הפסקה, אפשר להפעיל מנוי כבר עכשיו.`;

  const html = emailLayout({
    subject,
    preheader: message,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      eyebrow("עדכון חשוב", "warning"),
      heading("מאגר המועמדים עובר למודל מנוי"),
      greeting(hello),
      paragraph(
        `החל מ־${strong(input.switchAtLabel)}, הגישה למאגר המועמדים תהיה זמינה למנויים בלבד. עד אז, הגישה נשארת כמו היום.`,
      ),
      paragraph("כדי להמשיך לחפש מועמדים במאגר בלי הפסקה, אפשר להפעיל מנוי כבר עכשיו."),
      detailsTable([{ label: "תאריך המעבר", html: escapeHtml(input.switchAtLabel) }]),
      button(input.billingUrl, "לבחירת מנוי"),
    ].join(""),
  });

  const text = [hello, message, `לבחירת מנוי: ${input.billingUrl}`].join("\n\n");
  return { subject, html, text };
}
