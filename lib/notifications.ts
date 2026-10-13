/**
 * Central notification fan-out.
 *
 * Every site that wants to tell a user "something happened" should call
 * `notify(...)` rather than touching `prisma.notification.create` and
 * `sendMail` separately. This file owns:
 *
 *   1. Writing the in-app row (always — PRD §0: in-app is mandatory).
 *   2. Reading the user's `NotificationPreference` for the given type.
 *      Missing preference row defaults to email ON + WhatsApp ON
 *      (subject to candidate WhatsApp consent) + IMMEDIATE timing.
 *   3. Dispatching email and/or WhatsApp accordingly — but only for
 *      types whose timing is IMMEDIATE. DAILY_DIGEST timing skips the
 *      immediate email; the digest cron picks the row up by querying
 *      `digestedAt IS NULL` later.
 *
 * Templates live in `lib/mail.ts`. Build the SendMail payload here once
 * for a notification kind so trigger sites just pass the data.
 */

import {
  JobStatus,
  NotificationType,
  TemplateChannel,
  UserRole,
  type PrismaClient,
  type UserStatus,
} from "@prisma/client";

import { isVisibleAccountStatus } from "@/lib/account-visibility";
import { resolveTemplate } from "@/lib/notification-templates";
import { prisma as defaultPrisma } from "@/lib/prisma";
import {
  appUrl,
  buildApplicationFromInviteEmail,
  buildApplyReminderEmail,
  buildApplyReminderNudgeEmail,
  buildOverrideEmail,
  buildCandidateMatchEmail,
  buildDbPricingSwitchEmail,
  buildEmployerMatchEmail,
  buildInviteEmail,
  buildJobExpiringEmail,
  buildNewApplicationEmail,
  buildPaymentFailedEmail,
  buildProfileNudgeEmail,
  buildSubscriptionExpiryEmail,
  buildSupportInboundAdminEmail,
  buildSupportMessageEmail,
  sendMail,
} from "@/lib/mail";
import { sendWhatsAppText } from "@/lib/whatsapp";

type Tx = PrismaClient | Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

// Which types respect the DAILY_DIGEST timing toggle. Everything else
// ships immediately regardless of the user's `timing` column — per
// PRD §0 only match notifications have a timing choice.
const DIGESTABLE_TYPES = new Set<NotificationType>([NotificationType.MATCH_UPDATE]);

export type NotifyPayload =
  | {
      type: "MATCH_UPDATE_CANDIDATE";
      title: string;
      body: string;
      jobId: string;
      data: {
        jobTitle: string;
        companyLabel: string;
        matchPercent: number;
      };
    }
  | {
      type: "MATCH_UPDATE_EMPLOYER";
      title: string;
      body: string;
      jobId: string;
      data: {
        candidateLabel: string;
        jobTitle: string;
        matchPercent: number;
      };
    }
  | {
      type: "APPLICATION";
      title: string;
      body: string;
      jobId: string;
      data: {
        candidateName: string;
        jobTitle: string;
        matchPercent: number | null;
      };
    }
  | {
      type: "APPLICATION_FROM_INVITE";
      title: string;
      body: string;
      jobId: string;
      data: {
        candidateName: string;
        jobTitle: string;
      };
    }
  | {
      type: "MESSAGE";
      title: string;
      body: string;
      jobId?: string;
    }
  | {
      type: "INVITE";
      title: string;
      body: string;
      jobId: string;
      data: {
        jobTitle: string;
        employerLabel: string;
        candidateFirstName: string | null;
        note: string | null;
      };
    }
  | {
      type: "REJECTION";
      title: string;
      body: string;
      jobId: string;
    }
  | {
      type: "EXPIRY";
      title: string;
      body: string;
      jobId: string;
    }
  | {
      type: "JOB_EXPIRING";
      title: string;
      body: string;
      jobId: string;
      data: { jobTitle: string; daysRemaining: number };
    }
  | {
      type: "SUBSCRIPTION_EXPIRING";
      title: string;
      body: string;
      data: { daysRemaining: number; expiresAtLabel: string };
    }
  | {
      type: "PAYMENT_FAILED";
      title: string;
      body: string;
      data: { amountIls: number | null };
    }
  | {
      type: "SUPPORT_MESSAGE";
      title: string;
      body: string;
      data: { excerpt: string };
    }
  | {
      type: "PROFILE_NUDGE";
      title: string;
      body: string;
    }
  | {
      type: "DB_PRICING_SWITCH";
      title: string;
      body: string;
      data: { switchAtLabel: string };
    }
  | {
      // In-app row for a successful purchase. The detailed receipt email
      // is sent separately by the Stripe webhook, so this is in-app only
      // (buildEmail returns null) to avoid a duplicate email.
      type: "PAYMENT_SUCCESS";
      title: string;
      body: string;
    }
  | {
      // Employer-triggered reminder to a matching candidate who never
      // applied (lib/apply-reminders.ts). Copy is provisional.
      type: "APPLY_REMINDER";
      title: string;
      body: string;
      jobId: string;
      data: { jobTitle: string; companyLabel: string };
    }
  | {
      // One-time employer nudge 48h after publish when no apply-reminder
      // was sent yet (cron/apply-reminder-nudge). Copy is provisional.
      type: "APPLY_REMINDER_NUDGE";
      title: string;
      body: string;
      jobId: string;
      data: { jobTitle: string };
    }
  | {
      // Inbound support message from a candidate/employer → alert admins.
      // Distinct from SUPPORT_MESSAGE (admin→user reply) so the email copy
      // is admin-facing. Maps to the SUPPORT_MESSAGE db type.
      type: "SUPPORT_MESSAGE_ADMIN";
      title: string;
      body: string;
      data: { senderName: string; excerpt: string };
    };

type RecipientUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: "CANDIDATE" | "EMPLOYER" | null;
  candidate: { whatsappConsent: boolean } | null;
  employer: { companyName: string | null } | null;
};

type Channels = {
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  isDigest: boolean;
};

function resolveChannels(
  pref: { emailEnabled: boolean; whatsappEnabled: boolean; timing: "IMMEDIATE" | "DAILY_DIGEST" } | null,
  user: RecipientUser,
  type: NotificationType,
): Channels {
  // Missing preference row = opted in to everything respecting consent,
  // immediate timing.
  const emailEnabled = pref ? pref.emailEnabled : true;
  const whatsappRequested = pref ? pref.whatsappEnabled : true;
  const whatsappConsent = user.candidate?.whatsappConsent !== false;
  const whatsappEnabled = whatsappRequested && whatsappConsent;
  const isDigest = DIGESTABLE_TYPES.has(type) && (pref?.timing ?? "IMMEDIATE") === "DAILY_DIGEST";
  return { emailEnabled, whatsappEnabled, isDigest };
}

function mapToDbType(t: NotifyPayload["type"]): NotificationType {
  switch (t) {
    case "MATCH_UPDATE_CANDIDATE":
    case "MATCH_UPDATE_EMPLOYER":
      return NotificationType.MATCH_UPDATE;
    case "APPLICATION":
      return NotificationType.APPLICATION;
    case "APPLICATION_FROM_INVITE":
      return NotificationType.APPLICATION_FROM_INVITE;
    case "MESSAGE":
      return NotificationType.MESSAGE;
    case "INVITE":
      return NotificationType.INVITE;
    case "REJECTION":
      return NotificationType.REJECTION;
    case "EXPIRY":
      return NotificationType.EXPIRY;
    case "JOB_EXPIRING":
      return NotificationType.JOB_EXPIRING;
    case "SUBSCRIPTION_EXPIRING":
      return NotificationType.SUBSCRIPTION_EXPIRING;
    case "PAYMENT_FAILED":
      return NotificationType.PAYMENT_FAILED;
    case "PAYMENT_SUCCESS":
      return NotificationType.PAYMENT_SUCCESS;
    case "SUPPORT_MESSAGE":
    case "SUPPORT_MESSAGE_ADMIN":
      return NotificationType.SUPPORT_MESSAGE;
    case "PROFILE_NUDGE":
      return NotificationType.PROFILE_NUDGE;
    case "DB_PRICING_SWITCH":
      return NotificationType.DB_PRICING_SWITCH;
    case "APPLY_REMINDER":
      return NotificationType.APPLY_REMINDER;
    case "APPLY_REMINDER_NUDGE":
      return NotificationType.APPLY_REMINDER_NUDGE;
  }
}

/**
 * Notification type → template registry key (PRD §10.4).
 *
 * Only the contexts the PRD names are mapped. An unmapped type has no
 * admin-editable template and always uses its built-in copy, which is the
 * safe default — a missing entry costs nothing, a wrong one would send
 * the wrong words.
 */
const TEMPLATE_KEY_BY_TYPE: Partial<Record<NotifyPayload["type"], string>> = {
  INVITE: "candidate.invited_to_apply",
  MATCH_UPDATE_CANDIDATE: "candidate.new_matching_job",
  MATCH_UPDATE_EMPLOYER: "employer.new_matching_candidate",
  APPLICATION: "employer.new_application",
  APPLICATION_FROM_INVITE: "employer.new_application",
  JOB_EXPIRING: "employer.job_expiring",
  PAYMENT_FAILED: "employer.payment_failed",
  PROFILE_NUDGE: "candidate.profile_incomplete",
  SUPPORT_MESSAGE: "support.new_message",
  DB_PRICING_SWITCH: "employer.db_pricing_switch",
  APPLY_REMINDER: "candidate.apply_reminder",
  APPLY_REMINDER_NUDGE: "employer.apply_reminder_nudge",
};

/** Values offered to an admin-authored template as `{{placeholders}}`. */
function templateVariables(
  user: RecipientUser,
  payload: NotifyPayload,
): Record<string, string | number | null | undefined> {
  const data = "data" in payload ? (payload.data as Record<string, unknown>) : {};
  return {
    candidateName: user.role === "CANDIDATE" ? user.fullName : (data.candidateName as string),
    employerName: user.employer?.companyName ?? user.fullName ?? null,
    jobTitle: data.jobTitle as string,
    matchPercent: data.matchPercent as number,
    daysRemaining: data.daysRemaining as number,
    switchDate: data.switchAtLabel as string,
    amount: data.amount as string,
    appUrl: appUrl("/dashboard"),
  };
}

/**
 * Apply an admin's template override if one exists (PRD §10.4), otherwise
 * fall through to the built-in copy. Returning the built-in on every miss
 * — including on a lookup failure — is what keeps this layer safe to add
 * to a live notification path.
 */
async function buildEmailWithOverride(
  user: RecipientUser,
  payload: NotifyPayload,
): Promise<{ subject: string; html: string; text: string } | null> {
  const builtIn = buildEmail(user, payload);
  const key = TEMPLATE_KEY_BY_TYPE[payload.type];
  if (!key) return builtIn;

  const override = await resolveTemplate(
    key,
    TemplateChannel.EMAIL,
    templateVariables(user, payload),
  );
  if (!override) return builtIn;

  return buildOverrideEmail({
    // An override may customise only the body and leave the subject to the
    // built-in one.
    subject: override.subject ?? builtIn?.subject ?? payload.title,
    body: override.body,
    actionUrl: appUrl("/dashboard"),
    actionLabel: "פתיחת Clever",
  });
}

function buildEmail(
  user: RecipientUser,
  payload: NotifyPayload,
): { subject: string; html: string; text: string } | null {
  switch (payload.type) {
    case "MATCH_UPDATE_CANDIDATE":
      return buildCandidateMatchEmail({
        fullName: user.fullName,
        jobTitle: payload.data.jobTitle,
        companyLabel: payload.data.companyLabel,
        matchPercent: payload.data.matchPercent,
        jobUrl: appUrl(`/dashboard/candidate/jobs?openJob=${encodeURIComponent(payload.jobId)}`),
      });
    case "MATCH_UPDATE_EMPLOYER":
      return buildEmployerMatchEmail({
        employerName: user.employer?.companyName ?? user.fullName ?? null,
        candidateLabel: payload.data.candidateLabel,
        jobTitle: payload.data.jobTitle,
        matchPercent: payload.data.matchPercent,
        recommendationsUrl: appUrl(`/dashboard/employer?openJob=${encodeURIComponent(payload.jobId)}`),
      });
    case "APPLICATION":
      return buildNewApplicationEmail({
        employerName: user.employer?.companyName ?? user.fullName ?? null,
        jobTitle: payload.data.jobTitle,
        candidateName: payload.data.candidateName,
        matchPercent: payload.data.matchPercent,
        candidatesUrl: appUrl("/dashboard/employer/candidates"),
      });
    case "APPLICATION_FROM_INVITE":
      return buildApplicationFromInviteEmail({
        employerName: user.employer?.companyName ?? user.fullName ?? null,
        jobTitle: payload.data.jobTitle,
        candidateName: payload.data.candidateName,
        candidatesUrl: appUrl("/dashboard/employer/candidates"),
      });
    case "JOB_EXPIRING":
      return buildJobExpiringEmail({
        employerName: user.employer?.companyName ?? user.fullName ?? null,
        jobTitle: payload.data.jobTitle,
        daysRemaining: payload.data.daysRemaining,
        billingUrl: appUrl("/dashboard/employer/billing"),
        renewUrl: appUrl(`/dashboard/employer?openJob=${encodeURIComponent(payload.jobId)}`),
      });
    case "SUBSCRIPTION_EXPIRING":
      return buildSubscriptionExpiryEmail({
        fullName: user.fullName,
        daysRemaining: payload.data.daysRemaining,
        expiresAtLabel: payload.data.expiresAtLabel,
        renewUrl: appUrl("/dashboard/employer/billing"),
      });
    case "PAYMENT_FAILED":
      return buildPaymentFailedEmail({
        employerName: user.employer?.companyName ?? user.fullName ?? null,
        amountIls: payload.data.amountIls,
        billingUrl: appUrl("/dashboard/employer/billing"),
      });
    case "SUPPORT_MESSAGE":
      return buildSupportMessageEmail({
        fullName: user.fullName,
        excerpt: payload.data.excerpt,
        supportUrl: appUrl(
          user.role === "CANDIDATE"
            ? "/dashboard/candidate/messages"
            : "/dashboard/employer/messages",
        ),
      });
    case "SUPPORT_MESSAGE_ADMIN":
      return buildSupportInboundAdminEmail({
        operatorName: user.fullName,
        senderName: payload.data.senderName,
        excerpt: payload.data.excerpt,
        supportUrl: appUrl("/dashboard/admin/support"),
      });
    case "PAYMENT_SUCCESS":
      // In-app only — the Stripe webhook already emails a full receipt.
      return null;
    case "PROFILE_NUDGE":
      return buildProfileNudgeEmail({
        fullName: user.fullName,
        profileUrl: appUrl("/dashboard/candidate/profile"),
      });
    case "DB_PRICING_SWITCH":
      return buildDbPricingSwitchEmail({
        fullName: user.fullName,
        switchAtLabel: payload.data.switchAtLabel,
        billingUrl: appUrl("/dashboard/employer/billing"),
      });
    case "APPLY_REMINDER":
      return buildApplyReminderEmail({
        fullName: user.fullName,
        jobTitle: payload.data.jobTitle,
        companyLabel: payload.data.companyLabel,
        jobUrl: appUrl(`/dashboard/candidate/jobs?openJob=${encodeURIComponent(payload.jobId)}`),
      });
    case "APPLY_REMINDER_NUDGE":
      return buildApplyReminderNudgeEmail({
        employerName: user.employer?.companyName ?? user.fullName ?? null,
        jobTitle: payload.data.jobTitle,
        jobUrl: appUrl(`/dashboard/employer?openJob=${encodeURIComponent(payload.jobId)}`),
      });
    case "INVITE":
      return buildInviteEmail({
        candidateName: payload.data.candidateFirstName,
        jobTitle: payload.data.jobTitle,
        employerName: payload.data.employerLabel,
        note: payload.data.note,
        applyUrl: appUrl("/dashboard/candidate/jobs"),
      });
    case "MESSAGE":
    case "REJECTION":
    case "EXPIRY":
      // No bespoke templates today — these live in-app only. Add a
      // template here when copy is approved for the channel.
      return null;
  }
}

/**
 * Send one notification to one user.
 *
 *   - Always writes the in-app Notification row.
 *   - For IMMEDIATE timing types: sends email (if user opted in) and
 *     WhatsApp (if user opted in AND has WhatsApp consent AND a phone).
 *   - For DIGEST timing types: just writes the row with
 *     `digestedAt = null`; the digest cron will pick it up.
 *
 * Pass an optional `client` to participate in an outer transaction.
 */
export async function notify(
  userId: string,
  payload: NotifyPayload,
  client: Tx = defaultPrisma,
): Promise<{ notificationId: string }> {
  const dbType = mapToDbType(payload.type);

  // Best-effort fetch — if the user is gone we just skip silently.
  const user = (await (client as PrismaClient).user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      status: true,
      candidate: { select: { whatsappConsent: true } },
      employer: { select: { companyName: true } },
    },
  })) as (RecipientUser & { status: UserStatus }) | null;

  // Suspended, banned and deleted accounts get nothing — not even the
  // in-app row, since they can't sign in to read it.
  if (!user || !isVisibleAccountStatus(user.status)) {
    return { notificationId: "" };
  }

  const pref = await (client as PrismaClient).notificationPreference.findUnique({
    where: { userId_type: { userId, type: dbType } },
  });

  const channels = resolveChannels(pref, user, dbType);

  // Step 1 — in-app row. The `digestedAt` column gets set later by the
  // digest cron once the row is rolled into a batched email.
  const notif = await (client as PrismaClient).notification.create({
    data: {
      userId,
      type: dbType,
      title: payload.title,
      body: payload.body,
      jobId: "jobId" in payload ? payload.jobId ?? null : null,
    },
  });

  // Step 2 — digest types stop here.
  if (channels.isDigest) {
    return { notificationId: notif.id };
  }

  // Step 3 — immediate channels. We fire in parallel; both are best-
  // effort. Failures don't block the in-app row that's already written.
  const tasks: Promise<unknown>[] = [];

  if (channels.emailEnabled && user.email) {
    const message = await buildEmailWithOverride(user, payload);
    if (message) {
      tasks.push(
        sendMail({
          to: { email: user.email, name: user.fullName ?? null },
          subject: message.subject,
          html: message.html,
          text: message.text,
        }).then((result) => {
          if (result.sent) {
            return (client as PrismaClient).notification.update({
              where: { id: notif.id },
              data: { emailedAt: new Date() },
            });
          }
        }),
      );
    }
  }

  // INVITE has a dedicated WhatsApp sender (sendWhatsAppInvite on the
  // approved template) called at the invite trigger site — sending here
  // too would double-message the candidate once a non-Meta provider is
  // live. SUPPORT_MESSAGE_ADMIN targets internal admins who shouldn't be
  // WhatsApp'd. Both are excluded from the generic text path.
  const WHATSAPP_EXCLUDED_TYPES = new Set<NotifyPayload["type"]>([
    "INVITE",
    "SUPPORT_MESSAGE_ADMIN",
  ]);
  if (
    channels.whatsappEnabled &&
    user.phone &&
    !WHATSAPP_EXCLUDED_TYPES.has(payload.type)
  ) {
    const message = await buildEmailWithOverride(user, payload);
    if (message) {
      // Reuse the email's plain-text body as the single {{1}} of the
      // approved Gupshup notification template. It already greets by name
      // ("שלום <name>,") and ends with the CTA link, so the WhatsApp
      // message carries both the name and the link with no template change.
      // sendGupshupTemplate flattens its newlines to satisfy Meta.
      tasks.push(
        sendWhatsAppText({ toPhone: user.phone, text: message.text }),
      );
    }
  }

  await Promise.allSettled(tasks);
  return { notificationId: notif.id };
}

/** Fan-out helper for multi-recipient events (e.g. expiry → all applicants). */
export async function notifyMany(
  userIds: string[],
  payloadFor: (userId: string) => NotifyPayload,
  client: Tx = defaultPrisma,
): Promise<void> {
  await Promise.allSettled(userIds.map((uid) => notify(uid, payloadFor(uid), client)));
}

/**
 * Notify the owning employer of each job a candidate has newly matched
 * (MATCH_UPDATE_EMPLOYER). `jobIds` should be the threshold-crossing set
 * returned by `recalculateCandidateMatches` so employers aren't
 * re-notified for matches they already saw. Best-effort.
 */
export async function notifyEmployersOfNewCandidateMatches(
  candidateId: string,
  jobIds: string[],
  client: Tx = defaultPrisma,
): Promise<void> {
  if (!jobIds.length) return;
  const prisma = client as PrismaClient;

  const [candidate, jobs, matches] = await Promise.all([
    prisma.candidateProfile.findUnique({
      where: { id: candidateId },
      select: { user: { select: { firstName: true, fullName: true } } },
    }),
    prisma.jobPosting.findMany({
      where: { id: { in: jobIds }, status: JobStatus.LIVE },
      select: { id: true, title: true, employer: { select: { userId: true } } },
    }),
    prisma.candidateJobMatch.findMany({
      where: { candidateId, jobId: { in: jobIds } },
      select: { jobId: true, scorePercent: true },
    }),
  ]);

  // PRD §1.2: show the candidate's FIRST name only (respecting pre-
  // application anonymity) — never the full identity.
  const candidateLabel =
    candidate?.user?.firstName?.trim() ||
    candidate?.user?.fullName?.trim()?.split(/\s+/)[0] ||
    "מועמד חדש";
  const scoreByJob = new Map(matches.map((m) => [m.jobId, m.scorePercent]));

  await Promise.allSettled(
    jobs.map((job) =>
      notify(
        job.employer.userId,
        {
          type: "MATCH_UPDATE_EMPLOYER",
          title: "מועמד חדש בהתאמה גבוהה",
          body: `מועמד חדש תואם למשרה "${job.title}"`,
          jobId: job.id,
          data: {
            candidateLabel,
            jobTitle: job.title,
            matchPercent: scoreByJob.get(job.id) ?? 0,
          },
        },
        client,
      ),
    ),
  );
}

/**
 * Notify candidates who newly match a job (MATCH_UPDATE_CANDIDATE).
 * `candidateIds` should be the threshold-crossing set returned by
 * `recalculateJobMatches` — used when an already-live job is edited so
 * candidates who newly qualify learn about it (PRD §1.1 "updated").
 * Best-effort. Respects company anonymity in the payload.
 */
export async function notifyCandidatesOfNewJobMatches(
  jobId: string,
  candidateIds: string[],
  client: Tx = defaultPrisma,
): Promise<void> {
  if (!candidateIds.length) return;
  const prisma = client as PrismaClient;

  const job = await prisma.jobPosting.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      title: true,
      adVisibility: true,
      employer: { select: { companyName: true, companyAnonymous: true } },
    },
  });
  if (!job) return;

  const anonymous = job.adVisibility === "Anonymous" || job.employer.companyAnonymous;
  const companyLabel = anonymous ? "" : job.employer.companyName ?? "";

  const matches = await prisma.candidateJobMatch.findMany({
    where: { jobId, candidateId: { in: candidateIds } },
    select: { scorePercent: true, candidate: { select: { userId: true } } },
  });

  await Promise.allSettled(
    matches.map((match) =>
      notify(
        match.candidate.userId,
        {
          type: "MATCH_UPDATE_CANDIDATE",
          title: "יש לך התאמה חדשה",
          body: `משרה עודכנה ועכשיו מתאימה לך: "${job.title}"`,
          jobId: job.id,
          data: {
            jobTitle: job.title,
            companyLabel,
            matchPercent: match.scorePercent,
          },
        },
        client,
      ),
    ),
  );
}

/**
 * Alert every admin/operator that a user sent an inbound support message.
 * In-app (+ admin-facing email); excluded from WhatsApp. Best-effort.
 */
export async function notifyAdminsOfSupportMessage(
  input: { senderName: string; excerpt: string },
  client: Tx = defaultPrisma,
): Promise<void> {
  const prisma = client as PrismaClient;
  const admins = await prisma.user.findMany({
    where: { role: UserRole.ADMIN },
    select: { id: true },
  });
  if (!admins.length) return;

  const title = "הודעת תמיכה חדשה";
  const body = `${input.senderName}: ${input.excerpt}`;
  await Promise.allSettled(
    admins.map((admin) =>
      notify(
        admin.id,
        {
          type: "SUPPORT_MESSAGE_ADMIN",
          title,
          body,
          data: { senderName: input.senderName, excerpt: input.excerpt },
        },
        client,
      ),
    ),
  );
}
