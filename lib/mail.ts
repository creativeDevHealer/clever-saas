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
 *   APP_URL            — the app's public address, e.g.
 *                        https://clever-saas.vercel.app. Every link in an
 *                        email body, plus the logo and fonts, is built from
 *                        it. Falls back to http://localhost:3000.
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
      "[mail] RESEND_API_KEY is not set - skipping email send.",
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
 * Absolute URL builder for links, the logo and fonts in email bodies.
 * Reads APP_URL and falls back to localhost so tests don't have to set it.
 * A blank value counts as unset — an empty base would turn every link into
 * a bare path that mail clients can't open.
 */
export function appUrl(path = "/"): string {
  const base = (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

// ── Templates ──────────────────────────────────────────────────────────────
//
// Every builder returns { subject, html, text }. Bodies are assembled from
// the block helpers below and wrapped in `emailLayout`, so the look lives
// in one place. Before editing, know that:
//
//  - Markup is table-based with inline styles. Gmail drops most <style>
//    rules and Outlook desktop renders with Word, so the <style> blocks in
//    the head are enhancements only — nothing depends on them.
//  - `text` doubles as the WhatsApp message body (lib/notifications.ts),
//    so it must open with the "שלום <name>," greeting and end with the link.
//  - Copy voice: candidates are addressed with forms that are written the
//    same for every gender (שלך, אותך, ביקשת), employers in the plural as a
//    company, and calls to action are plural imperatives (לחצו, השלימו).
//    Avoid gendered verbs about third parties ("הגיש/ה") — rephrase instead.
//  - The look is deliberately plain: white page, logo, text, one button,
//    hairline rules. Resist adding pills, cards and coloured bars.

export type EmailContent = { subject: string; html: string; text: string };

// Brand colours come from the logo (public/images/logo-black.svg).
const C = {
  brand: "#1F4CEF",
  ink: "#0A0C23",
  body: "#3D4257",
  muted: "#6B7085",
  rule: "#E6E8F0",
  quote: "#D3D7E3",
  /** Positive figures — the match score in a job/candidate row. */
  success: "#15803D",
} as const;

// The app's own typeface (app/layout.tsx), served from public/fonts. Apple
// Mail, iOS and most mobile clients load it; Gmail and Outlook ignore web
// fonts and fall back to Arial, which covers Hebrew well.
const FONT = "'Discovery Fs',Arial,'Segoe UI',Helvetica,sans-serif";
const FONT_FILES = [
  { weight: 400, file: "Discovery_Fs-Regular.ttf" },
  { weight: 600, file: "Discovery_Fs-Demibold.ttf" },
];

// PNG render of public/images/logo-black.svg at 3x (381×90) on white —
// Gmail and Outlook don't display SVG images.
const LOGO = { path: "/images/logo-black-email.png", width: 106, height: 25 };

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
  return `<strong style="font-weight:600;color:${C.ink};">${escapeHtml(text)}</strong>`;
}

function heading(text: string): string {
  return `<h1 class="h1" style="margin:0 0 24px;font-family:${FONT};font-size:24px;line-height:1.35;font-weight:600;color:${C.ink};">${escapeHtml(text)}</h1>`;
}

function greeting(text: string): string {
  return `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.7;color:${C.ink};">${escapeHtml(text)}</p>`;
}

function paragraph(html: string): string {
  return `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.7;color:${C.body};">${html}</p>`;
}

function smallNote(html: string): string {
  return `<p style="margin:16px 0 0;font-family:${FONT};font-size:14px;line-height:1.65;color:${C.muted};">${html}</p>`;
}

function link(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" target="_blank" style="color:${C.brand};text-decoration:underline;">${escapeHtml(label)}</a>`;
}

/**
 * Table-based "bulletproof" button: the coloured cell still paints in
 * Outlook, which ignores padding and background on a bare <a>.
 */
function button(href: string, label: string): string {
  return `<table role="presentation" class="btn" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px;">
    <tr><td align="center" bgcolor="${C.brand}" style="border-radius:8px;background:${C.brand};">
      <a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:13px 26px;font-family:${FONT};font-size:15px;font-weight:600;line-height:20px;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(label)}</a>
    </td></tr>
  </table>`;
}

/**
 * The job or candidate the email is about, set between two hairlines.
 * `aside` is a short positive figure shown at the end of the row, e.g.
 * "92% התאמה" — the value is set large and green so it reads at a glance.
 */
function item(input: {
  title: string;
  subtitle?: string | null;
  aside?: { value: string; label: string } | null;
}): string {
  const subtitle = input.subtitle
    ? `<div style="margin-top:3px;font-family:${FONT};font-size:14px;line-height:1.5;color:${C.muted};">${escapeHtml(input.subtitle)}</div>`
    : "";
  const aside = input.aside
    ? `<td align="left" valign="middle" style="padding:16px 16px 16px 0;white-space:nowrap;font-family:${FONT};font-size:15px;line-height:1.4;color:${C.muted};text-align:left;">
        <span dir="ltr" style="font-size:18px;font-weight:600;color:${C.success};">${escapeHtml(input.aside.value)}</span> ${escapeHtml(input.aside.label)}
      </td>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0;border-top:1px solid ${C.rule};border-bottom:1px solid ${C.rule};">
    <tr>
      <td valign="middle" style="padding:16px 0;">
        <div style="font-family:${FONT};font-size:17px;line-height:1.45;font-weight:600;color:${C.ink};">${escapeHtml(input.title)}</div>
        ${subtitle}
      </td>
      ${aside}
    </tr>
  </table>`;
}

/** Label / value rows, e.g. a receipt. Values are pre-escaped html. */
function detailsTable(rows: Array<{ label: string; html: string }>): string {
  const body = rows
    .map((row, i) => {
      const last = i === rows.length - 1 ? `border-bottom:1px solid ${C.rule};` : "";
      const cell = `padding:12px 0;border-top:1px solid ${C.rule};${last}font-family:${FONT};line-height:1.5;`;
      return `<tr>
        <td style="${cell}font-size:14px;color:${C.muted};">${escapeHtml(row.label)}</td>
        <td align="left" style="${cell}font-size:15px;font-weight:600;color:${C.ink};text-align:left;">${row.html}</td>
      </tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0;">${body}</table>`;
}

/** A message someone wrote (employer note, support reply), reply-quote style. */
function quote(text: string, label?: string): string {
  const caption = label
    ? `<div style="margin:0 0 4px;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.muted};">${escapeHtml(label)}</div>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 8px;">
    <tr><td style="padding:2px 16px 2px 0;border-right:2px solid ${C.quote};">
      ${caption}
      <div style="font-family:${FONT};font-size:15px;line-height:1.7;color:${C.body};">${multiline(text)}</div>
    </td></tr>
  </table>`;
}

/** Numbered "what to do next" list. */
function steps(items: Array<{ title: string; detail: string }>): string {
  const rows = items
    .map(
      (step, i) => `<tr>
        <td width="24" valign="top" style="padding:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.6;font-weight:600;color:${C.brand};">${i + 1}.</td>
        <td valign="top" style="padding:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.body};">
          ${strong(step.title)}<br />${escapeHtml(step.detail)}
        </td>
      </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 0;">${rows}</table>`;
}

// ── Shared email layout ───────────────────────────────────────────────────

function fontFaces(): string {
  return FONT_FILES.map(
    (f) =>
      `@font-face { font-family:'Discovery Fs'; font-style:normal; font-weight:${f.weight}; src:url('${appUrl(`/fonts/${f.file}`)}') format('truetype'); }`,
  ).join("\n  ");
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
  /** "צוות Clever" under the body. Off for internal and admin-written mail. */
  signoff?: boolean;
  /** A warm line set directly above "צוות Clever", letter-signature style. */
  closing?: string;
}): string {
  const reason = input.reason ?? "קיבלת את המייל הזה כי יש לך חשבון ב־Clever.";
  const settings = input.settingsUrl
    ? ` <a href="${escapeHtml(input.settingsUrl)}" target="_blank" style="color:${C.muted};text-decoration:underline;">לניהול ההתראות</a>`
    : "";
  const signoff =
    input.signoff === false
      ? ""
      : `<p style="margin:32px 0 0;font-family:${FONT};font-size:16px;line-height:1.7;color:${C.body};">${
          input.closing ? `${escapeHtml(input.closing)}<br />` : ""
        }צוות Clever</p>`;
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
<!--[if !mso]><!-->
<style>
  ${fontFaces()}
</style>
<!--<![endif]-->
<!--[if mso]><style>body, table, td, p, a, h1, div, span { font-family: Arial, sans-serif !important; }</style><![endif]-->
<style>
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
  a { color:${C.brand}; }
  @media (max-width:620px) {
    .outer { padding:32px 20px !important; }
    .h1 { font-size:22px !important; }
    .btn, .btn td, .btn a { display:block !important; width:100% !important; box-sizing:border-box; text-align:center !important; }
  }
</style>
</head>
<body dir="rtl" style="margin:0;padding:0;background:#ffffff;">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#ffffff;">${escapeHtml(input.preheader)}${previewPad}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;">
    <tr><td align="center" class="outer" style="padding:48px 24px;">
      <!--[if mso]><table role="presentation" width="560" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;">
        <tr><td align="right" style="padding:0 0 40px;">
          <a href="${escapeHtml(appUrl("/"))}" target="_blank" style="display:inline-block;text-decoration:none;"><img src="${escapeHtml(appUrl(LOGO.path))}" width="${LOGO.width}" height="${LOGO.height}" alt="Clever" style="display:block;border:0;outline:none;width:${LOGO.width}px;height:${LOGO.height}px;font-family:${FONT};font-size:20px;font-weight:600;color:${C.ink};" /></a>
        </td></tr>
        <tr><td dir="rtl" align="right" style="text-align:right;font-family:${FONT};color:${C.body};">
          ${input.body}
          ${signoff}
        </td></tr>
        <tr><td align="right" style="padding:44px 0 0;">
          <div style="border-top:1px solid ${C.rule};padding-top:20px;font-family:${FONT};font-size:12px;line-height:1.8;color:${C.muted};text-align:right;">
            ${escapeHtml(reason)}${settings}<br />
            זהו מייל אוטומטי, אין להשיב לכתובת זו.<br />
            <span dir="ltr">© ${new Date().getFullYear()} Clever</span>
          </div>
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
    // The admin writes the whole message, sign-off included.
    signoff: false,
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
  const subject = `${input.employerName} מזמינים אותך להגיש מועמדות - ${input.jobTitle}`;

  const html = emailLayout({
    subject,
    preheader: `${input.employerName} חושבים שהפרופיל שלך מתאים למשרה ${input.jobTitle}.`,
    settingsUrl: notificationSettingsUrl("CANDIDATE"),
    body: [
      heading(`${input.employerName} מזמינים אותך להגיש מועמדות`),
      greeting(hello),
      paragraph(
        `${strong(input.employerName)} ראו את הפרופיל שלך ב־Clever, וחושבים שהוא מתאים למשרה הזו:`,
      ),
      item({ title: input.jobTitle, subtitle: input.employerName }),
      note ? quote(note, `הודעה מ־${input.employerName}:`) : "",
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
    ? "ברוכים הבאים ל־Clever - הגיוס הבא שלכם מתחיל כאן"
    : "ברוכים הבאים ל־Clever - משרת המכירות הבאה שלך מתחילה כאן";

  const title = isEmployer ? "ברוכים הבאים ל־Clever" : "ברוכים הבאים ל־Clever 💙";

  // Opening lines before the numbered steps. The candidate version is
  // deliberately warmer and spells out what Clever saves them from.
  const intro = isEmployer
    ? [
        "שמחים שהצטרפתם. Clever מחברת בין חברות לאנשי המכירות שמתאימים להן. כדי להתחיל לקבל מועמדים, נשארו רק כמה צעדים:",
      ]
    : [
        "כיף שהצטרפת אלינו!",
        "Clever נבנתה כדי לעזור לך למצוא משרות מכירה שבאמת מתאימות לך - בלי לשלוח קו״ח לכל מקום ובלי לבזבז זמן על משרות שלא רלוונטיות עבורך.",
        "כדי להתחיל, נשארו רק כמה צעדים קצרים:",
      ];

  const nextSteps = isEmployer
    ? [
        { title: "השלימו את פרופיל החברה", detail: "כמה פרטים על החברה עוזרים למועמדים להכיר אתכם." },
        { title: "פרסמו משרה ראשונה", detail: "הגדירו את הדרישות, והמערכת תתחיל לחפש מועמדים מתאימים." },
        { title: "קבלו מועמדים מותאמים", detail: "מועמדויות והמלצות יגיעו ישירות אליכם." },
      ]
    : [
        { title: "השלימו את הפרופיל", detail: "ככל שהפרופיל מלא יותר, כך ההתאמות שתקבלו יהיו מדויקות יותר." },
        { title: "הגדירו מה אתם מחפשים", detail: "ספרו לנו איזה תפקיד, אזור ותנאים מתאימים לכם - ואנחנו נעשה את החיבור." },
        { title: "התחילו לקבל התאמות והזמנות", detail: "תוכלו לראות משרות שמתאימות לכם ולקבל גם הזמנות ישירות ממעסיקים." },
      ];

  const closing = isEmployer ? undefined : "מחכים לראות לאן זה יוביל אתכם 🙂";

  const html = emailLayout({
    subject,
    preheader: isEmployer
      ? "שלושה צעדים קצרים, ואתם מתחילים לקבל מועמדים מותאמים."
      : "שלושה צעדים קצרים, ואפשר להתחיל לקבל התאמות.",
    settingsUrl: notificationSettingsUrl(input.role),
    closing,
    body: [
      heading(title),
      greeting(hello),
      ...intro.map((line) => paragraph(escapeHtml(line))),
      steps(nextSteps),
      button(input.loginUrl, "כניסה לחשבון"),
    ].join(""),
  });

  const text = [
    hello,
    title,
    ...intro,
    nextSteps.map((step, i) => `${i + 1}. ${step.title}\n   ${step.detail}`).join("\n"),
    `כניסה לחשבון: ${input.loginUrl}`,
    [closing, "צוות Clever"].filter(Boolean).join("\n"),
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
        "הקישור בתוקף ל־60 דקות. לא ביקשת לאפס את הסיסמה? אפשר להתעלם מהמייל - הסיסמה שלך לא תשתנה.",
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
    "לא ביקשת לאפס את הסיסמה? אפשר להתעלם מהמייל - הסיסמה שלך לא תשתנה.",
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
  const subject = `התשלום התקבל - ${typeLabel}`;
  const amount = formatIls(input.amountIls);

  const html = emailLayout({
    subject,
    preheader: `קיבלנו את התשלום על ${input.packageLabel} (${amount}). תודה!`,
    reason: "קיבלת את המייל הזה כאישור על רכישה בחשבון שלך ב־Clever.",
    body: [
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
        { label: "סכום ששולם", html: `<span dir="ltr">${escapeHtml(amount)}</span>` },
      ]),
      button(input.billingUrl, "לעמוד החיוב"),
      input.invoiceUrl ? smallNote(`החשבונית זמינה להורדה: ${link(input.invoiceUrl, "להורדת החשבונית")}`) : "",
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
  const subject = `מועמדות חדשה מ־${input.candidateName} - ${input.jobTitle}`;
  const matchText = input.matchPercent != null ? ` (${input.matchPercent}% התאמה)` : "";

  const html = emailLayout({
    subject,
    preheader: `מועמדות חדשה מ־${input.candidateName} למשרה ${input.jobTitle}${matchText}.`,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      heading("⭐ התקבלה מועמדות חדשה"),
      greeting(hello),
      paragraph(`יש לכם מועמדות חדשה למשרה ${strong(input.jobTitle)}:`),
      item({
        title: input.candidateName,
        subtitle: `הגשה למשרה: ${input.jobTitle}`,
        aside: input.matchPercent != null ? { value: `${input.matchPercent}%`, label: "התאמה" } : null,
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
  const subject = `ההזמנה שלכם נענתה: ${input.candidateName} - ${input.jobTitle}`;

  const html = emailLayout({
    subject,
    preheader: `התקבלה מועמדות מ־${input.candidateName} בעקבות ההזמנה ששלחתם.`,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      heading("ההזמנה שלכם נענתה"),
      greeting(hello),
      paragraph(
        `התקבלה מועמדות מ־${strong(input.candidateName)} למשרה ${strong(input.jobTitle)}, בעקבות ההזמנה ששלחתם.`,
      ),
      item({ title: input.candidateName, subtitle: `הגשה למשרה: ${input.jobTitle}` }),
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
  const subject =
    input.daysRemaining === 3
      ? `שלושה ימים לסיום פרסום המודעה "${input.jobTitle}"`
      : input.daysRemaining === 1
        ? `מחר מסתיים פרסום המודעה "${input.jobTitle}"`
        : `פרסום המודעה "${input.jobTitle}" מסתיים ${when}`;

  const html = emailLayout({
    subject,
    preheader: `חדשו את הפרסום כדי להמשיך לקבל מועמדויות למשרה ${input.jobTitle}.`,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      heading(`פרסום המשרה מסתיים ${when}`),
      greeting(hello),
      paragraph("כדי להמשיך לקבל מועמדויות יש לחדש את פרסום המשרה לפני שהוא מסתיים:"),
      item({ title: input.jobTitle }),
      button(input.renewUrl, "לחידוש המשרה"),
      smallNote(`נגמרו הקרדיטים? ${link(input.billingUrl, "לרכישת חבילה בעמוד החיוב")}`),
    ].join(""),
  });

  const text = [
    hello,
    `פרסום המשרה "${input.jobTitle}" מסתיים ${when}. כדי להמשיך לקבל מועמדויות יש לחדש את פרסום המשרה לפני שהוא מסתיים.`,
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
  const subject = "התשלום לא עבר - נדרש עדכון אמצעי תשלום";

  const html = emailLayout({
    subject,
    preheader: "עדכנו את אמצעי התשלום כדי שהשירות ימשיך לפעול ללא הפרעה.",
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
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
      heading("יש לך הודעה חדשה מצוות התמיכה"),
      greeting(hello),
      quote(input.excerpt, "צוות Clever כתב:"),
      button(input.supportUrl, "לצפייה ולמענה"),
      smallNote("את התשובה שלך אפשר לכתוב בצ'אט התמיכה במערכת - תשובות למייל הזה לא מגיעות אלינו."),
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
    signoff: false,
    body: [
      heading("הודעת תמיכה חדשה"),
      greeting(hello),
      paragraph(`התקבלה הודעה חדשה מ־${strong(input.senderName)}:`),
      quote(input.excerpt),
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
  const subject = `משרה חדשה בהתאמה של ${input.matchPercent}% - ${input.jobTitle}`;

  const headline = `⭐ מצאנו לך התאמה חדשה של ${input.matchPercent}%`;
  const intro =
    "עלתה ל־Clever משרה חדשה שמתאימה לפרופיל שלך בצורה גבוהה.\nשווה להציץ ולראות אם זו ההזדמנות הבאה שלך.";
  const closing = "בהצלחה 💙";

  const html = emailLayout({
    subject,
    preheader: `${input.jobTitle}${at} מתאימה לפרופיל שלך ב־${input.matchPercent}%.`,
    settingsUrl: notificationSettingsUrl("CANDIDATE"),
    closing,
    body: [
      // Greeting before the headline here, on purpose: the score sits in the
      // headline, so it reads as the opening line of a personal note.
      greeting(hello),
      heading(headline),
      paragraph(multiline(intro)),
      item({ title: input.jobTitle, subtitle: input.companyLabel || null }),
      button(input.jobUrl, "לצפייה במשרה"),
    ].join(""),
  });

  const text = [
    hello,
    headline,
    intro,
    `${input.jobTitle}${at}`,
    `לצפייה במשרה: ${input.jobUrl}`,
    `${closing}\nצוות Clever`,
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
  const subject = `מועמד חדש בהתאמה של ${input.matchPercent}% - ${input.jobTitle}`;

  const html = emailLayout({
    subject,
    preheader: `${input.candidateLabel} תואם ב־${input.matchPercent}% את המשרה ${input.jobTitle}.`,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      heading("מצאנו מועמד בהתאמה גבוהה"),
      greeting(hello),
      paragraph(`פרופיל חדש במאגר תואם את הדרישות של המשרה ${strong(input.jobTitle)}:`),
      item({
        title: input.candidateLabel,
        subtitle: `למשרה: ${input.jobTitle}`,
        aside: { value: `${input.matchPercent}%`, label: "התאמה" },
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
    .map((entry, i) => {
      const last = i === shown.length - 1 ? `border-bottom:1px solid ${C.rule};` : "";
      return `<tr><td style="padding:14px 0;border-top:1px solid ${C.rule};${last}">
        <a href="${escapeHtml(entry.href)}" target="_blank" style="font-family:${FONT};font-size:16px;line-height:1.45;font-weight:600;color:${C.brand};text-decoration:none;">${escapeHtml(entry.title)}</a>
        <div style="margin-top:3px;font-family:${FONT};font-size:14px;line-height:1.5;color:${C.muted};">${escapeHtml(entry.subtitle)}</div>
      </td></tr>`;
    })
    .join("");

  const html = emailLayout({
    subject,
    preheader: shown
      .slice(0, 3)
      .map((entry) => entry.title)
      .join(" · "),
    settingsUrl: notificationSettingsUrl(input.role),
    body: [
      heading(subject),
      greeting(hello),
      paragraph(escapeHtml(intro)),
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0;">${rows}</table>`,
      hidden > 0 ? smallNote(`ועוד ${hidden} התאמות נוספות מחכות לך במערכת.`) : "",
      button(input.homeUrl, ctaLabel),
    ].join(""),
  });

  const text = [
    hello,
    `${subject}. ${intro}`,
    shown.map((it) => `• ${it.title} - ${it.subtitle}\n${it.href}`).join("\n"),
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

// ── Apply reminder (employer-triggered → matching candidates) ─────────────
// PROVISIONAL COPY — the client will finalise the wording. The plain-text
// body is also what WhatsApp sends (via the generic Gupshup notification
// template in lib/notifications.ts), so it doubles as the provisional
// WhatsApp copy.

export function buildApplyReminderEmail(input: {
  fullName: string | null;
  jobTitle: string;
  companyLabel: string;
  jobUrl: string;
}): EmailContent {
  const firstName = input.fullName?.trim().split(/\s+/)[0] ?? "";
  const hello = firstName ? `היי ${firstName},` : "היי,";
  const at = input.companyLabel ? ` ב־${input.companyLabel}` : "";
  const subject = `תזכורת: עוד לא הגשת מועמדות למשרה ${input.jobTitle}`;
  const message = `מזכירים לך להגיש מועמדות למשרה ${input.jobTitle}${at}, שעלתה בהתאמה גבוהה לפרופיל שלך.`;

  const html = emailLayout({
    subject,
    preheader: message,
    settingsUrl: notificationSettingsUrl("CANDIDATE"),
    body: [
      greeting(hello),
      heading("מזכירים לך להגיש מועמדות"),
      paragraph(escapeHtml(message)),
      item({ title: input.jobTitle, subtitle: input.companyLabel || null }),
      button(input.jobUrl, "להגשת מועמדות"),
    ].join(""),
  });

  const text = [hello, message, `להגשת מועמדות: ${input.jobUrl}`].join("\n\n");
  return { subject, html, text };
}

// ── Apply-reminder nudge (employer, 48h after publish) ────────────────────
// PROVISIONAL COPY — placeholder wording until the client provides final
// text. Plain-text body doubles as the WhatsApp message.

export function buildApplyReminderNudgeEmail(input: {
  employerName: string | null;
  jobTitle: string;
  jobUrl: string;
}): EmailContent {
  const hello = greetingLine(input.employerName);
  const subject = `המודעה "${input.jobTitle}" באוויר כבר יומיים`;
  const message = `המודעה שלך '${input.jobTitle}' באוויר כבר יומיים — שגרו תזכורת להגשת מועמדות למועמדים המתאימים.`;
  const detail =
    "בלחיצה על \"שגרו תזכורת להגשת מועמדות\" בכרטיס המשרה, נשלח התראה לכל המועמדים שעלו בהתאמה למשרה ועדיין לא הגישו מועמדות.";

  const html = emailLayout({
    subject,
    preheader: message,
    settingsUrl: notificationSettingsUrl("EMPLOYER"),
    body: [
      heading("זה הזמן לשגר תזכורת למועמדים"),
      greeting(hello),
      paragraph(escapeHtml(message)),
      paragraph(escapeHtml(detail)),
      button(input.jobUrl, "למודעות שלי"),
    ].join(""),
  });

  const text = [hello, message, `למודעות שלי: ${input.jobUrl}`].join("\n\n");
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
      heading("מאגר המועמדים עובר למודל מנוי"),
      greeting(hello),
      paragraph(
        `החל מ־${strong(input.switchAtLabel)}, הגישה למאגר המועמדים תהיה זמינה למנויים בלבד. עד אז, הגישה נשארת כמו היום.`,
      ),
      paragraph("כדי להמשיך לחפש מועמדים במאגר בלי הפסקה, אפשר להפעיל מנוי כבר עכשיו."),
      button(input.billingUrl, "לבחירת מנוי"),
    ].join(""),
  });

  const text = [hello, message, `לבחירת מנוי: ${input.billingUrl}`].join("\n\n");
  return { subject, html, text };
}
