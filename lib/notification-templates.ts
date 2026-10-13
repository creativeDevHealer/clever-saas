import { TemplateChannel } from "@prisma/client";

import { prisma } from "./prisma";

/**
 * Admin-editable template overrides (PRD §10.4).
 *
 * This is an override *layer*, deliberately not a replacement. The ~16
 * `build*Email` functions in lib/mail.ts stay exactly as they are and
 * remain the fallback, so a deployment with no rows in
 * `NotificationTemplate` sends precisely what it sent before. An admin
 * editing a template adds a row; deleting it restores the built-in copy.
 *
 * That choice is what makes this safe to ship: migrating all templates
 * into the database would put every live notification behind new,
 * untested rendering code, and a bad row would silently break real mail.
 *
 * WhatsApp templates are registered here so admins can see what exists,
 * but they are read-only — Gupshup templates are approved by Meta and
 * cannot be rewritten at runtime.
 */

export type TemplateVariable = { name: string; description: string };

export type TemplateDefinition = {
  key: string;
  channel: TemplateChannel;
  /** Human-readable name shown in the admin list. */
  label: string;
  /** When this template fires. */
  context: string;
  /** Placeholders the admin may use, as `{{name}}`. */
  variables: TemplateVariable[];
  /** True when the content cannot be edited from the panel. */
  readOnly?: boolean;
};

const V = {
  candidateName: { name: "candidateName", description: "Candidate's full name" },
  employerName: { name: "employerName", description: "Employer / company name" },
  jobTitle: { name: "jobTitle", description: "Job title" },
  matchPercent: { name: "matchPercent", description: "Match score, e.g. 82" },
  appUrl: { name: "appUrl", description: "Link back into the platform" },
  daysRemaining: { name: "daysRemaining", description: "Days until expiry" },
  amount: { name: "amount", description: "Amount charged, formatted" },
  switchDate: { name: "switchDate", description: "Candidate-database switch date" },
} satisfies Record<string, TemplateVariable>;

/**
 * Every context PRD §10.4 lists, plus the ones already implemented in
 * lib/mail.ts. Keys are stable identifiers; renaming one orphans its
 * override, so treat them as an API.
 */
export const TEMPLATE_REGISTRY: TemplateDefinition[] = [
  {
    key: "candidate.invited_to_apply",
    channel: TemplateChannel.EMAIL,
    label: "Candidate invited to apply",
    context: "An employer invites a candidate to apply for a specific job.",
    variables: [V.candidateName, V.employerName, V.jobTitle, V.appUrl],
  },
  {
    key: "candidate.new_matching_job",
    channel: TemplateChannel.EMAIL,
    label: "Candidate - new matching job",
    context: "A newly published job matches a candidate above the alert threshold.",
    variables: [V.candidateName, V.jobTitle, V.matchPercent, V.appUrl],
  },
  {
    key: "employer.new_matching_candidate",
    channel: TemplateChannel.EMAIL,
    label: "Employer - new matching candidate",
    context: "A new candidate matches one of the employer's live jobs.",
    variables: [V.employerName, V.jobTitle, V.matchPercent, V.appUrl],
  },
  {
    key: "employer.new_application",
    channel: TemplateChannel.EMAIL,
    label: "Employer received a new application",
    context: "A candidate applies to one of the employer's jobs.",
    variables: [V.employerName, V.candidateName, V.jobTitle, V.appUrl],
  },
  {
    key: "employer.job_expiring",
    channel: TemplateChannel.EMAIL,
    label: "Job expiring soon",
    context: "Sent on the configured expiry-alert schedule before a job ends.",
    variables: [V.employerName, V.jobTitle, V.daysRemaining, V.appUrl],
  },
  {
    key: "employer.payment_failed",
    channel: TemplateChannel.EMAIL,
    label: "Payment failed",
    context: "A Stripe charge or renewal fails.",
    variables: [V.employerName, V.amount, V.appUrl],
  },
  {
    key: "candidate.profile_incomplete",
    channel: TemplateChannel.EMAIL,
    label: "Candidate incomplete profile reminder",
    context: "Sent after the configured delay to candidates with an incomplete profile.",
    variables: [V.candidateName, V.appUrl],
  },
  {
    key: "support.new_message",
    channel: TemplateChannel.EMAIL,
    label: "Support chat - new message",
    context: "An operator replies in a support thread.",
    variables: [V.appUrl],
  },
  {
    key: "employer.db_pricing_switch",
    channel: TemplateChannel.EMAIL,
    label: "Candidate database becoming paid",
    context: "Broadcast ahead of the free→paid switch date.",
    variables: [V.employerName, V.switchDate, V.appUrl],
  },
  {
    key: "candidate.apply_reminder",
    channel: TemplateChannel.EMAIL,
    label: "Candidate - apply reminder",
    context:
      "An employer clicks \"שגרו תזכורת להגשת מועמדות\" on a live job; sent to candidates matching ≥60% who never applied. Built-in copy is provisional.",
    variables: [V.candidateName, V.jobTitle, V.appUrl],
  },
  {
    key: "employer.apply_reminder_nudge",
    channel: TemplateChannel.EMAIL,
    label: "Employer - apply reminder nudge",
    context:
      "Sent once per job, 48h after it goes live, if the employer has not sent an apply reminder for it. Built-in copy is provisional.",
    variables: [V.employerName, V.jobTitle, V.appUrl],
  },
  // WhatsApp equivalents are surfaced read-only: Gupshup templates require
  // Meta approval and cannot be edited from here.
  {
    key: "candidate.invited_to_apply",
    channel: TemplateChannel.WHATSAPP,
    label: "Candidate invited to apply (WhatsApp)",
    context: "Gupshup template. Content is approved by Meta and cannot be edited here.",
    variables: [V.candidateName, V.jobTitle],
    readOnly: true,
  },
  {
    key: "candidate.new_matching_job",
    channel: TemplateChannel.WHATSAPP,
    label: "Candidate - new matching job (WhatsApp)",
    context: "Gupshup template. Content is approved by Meta and cannot be edited here.",
    variables: [V.candidateName, V.jobTitle],
    readOnly: true,
  },
  // PROVISIONAL: these two currently go out through the generic Gupshup
  // notification template carrying the email's plain-text body. The client
  // will finalise the wording, after which a dedicated template can be
  // submitted to Meta.
  {
    key: "candidate.apply_reminder",
    channel: TemplateChannel.WHATSAPP,
    label: "Candidate - apply reminder (WhatsApp, provisional)",
    context:
      "PROVISIONAL copy: \"היי, מזכירים לך להגיש מועמדות למשרה <job title>\" + job link. Sent via the generic Gupshup notification template; final wording pending from the client.",
    variables: [V.candidateName, V.jobTitle],
    readOnly: true,
  },
  {
    key: "employer.apply_reminder_nudge",
    channel: TemplateChannel.WHATSAPP,
    label: "Employer - apply reminder nudge (WhatsApp, provisional)",
    context:
      "PROVISIONAL copy: \"המודעה שלך '<title>' באוויר כבר יומיים — שגרו תזכורת להגשת מועמדות למועמדים המתאימים\". Sent via the generic Gupshup notification template; final wording pending from the client.",
    variables: [V.employerName, V.jobTitle],
    readOnly: true,
  },
];

export function findTemplateDefinition(
  key: string,
  channel: TemplateChannel,
): TemplateDefinition | null {
  return TEMPLATE_REGISTRY.find((t) => t.key === key && t.channel === channel) ?? null;
}

export type ResolvedTemplate = { subject: string | null; body: string };

/**
 * Look up an admin override and interpolate it.
 *
 * Returns null when there is no enabled override, which is the signal for
 * the caller to fall through to its hardcoded `build*Email` function. A
 * failed lookup also returns null, so a database problem degrades to the
 * built-in copy instead of dropping the notification.
 */
export async function resolveTemplate(
  key: string,
  channel: TemplateChannel,
  variables: Record<string, string | number | null | undefined> = {},
): Promise<ResolvedTemplate | null> {
  const definition = findTemplateDefinition(key, channel);
  if (definition?.readOnly) return null;

  try {
    const row = await prisma.notificationTemplate.findUnique({
      where: { key_channel: { key, channel } },
      select: { subject: true, body: true, enabled: true },
    });
    if (!row || !row.enabled) return null;

    return {
      subject: row.subject ? interpolate(row.subject, variables) : null,
      body: interpolate(row.body, variables),
    };
  } catch (err) {
    console.error("[notification-templates] lookup failed, using built-in copy", key, err);
    return null;
  }
}

/**
 * Replace `{{name}}` placeholders. An unknown or null-valued placeholder
 * becomes an empty string rather than being left as literal `{{name}}` —
 * a stray placeholder in a user-facing email reads as a bug, whereas a
 * missing word usually reads as a slightly terse sentence.
 */
export function interpolate(
  template: string,
  variables: Record<string, string | number | null | undefined>,
): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, name: string) => {
    const value = variables[name];
    return value === null || value === undefined ? "" : String(value);
  });
}

/** Placeholders used in a template that the registry doesn't define. */
export function findUnknownVariables(body: string, definition: TemplateDefinition): string[] {
  const known = new Set(definition.variables.map((v) => v.name));
  const used = new Set<string>();
  for (const match of body.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) {
    if (!known.has(match[1])) used.add(match[1]);
  }
  return [...used];
}
