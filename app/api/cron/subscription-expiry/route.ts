import { NotificationType } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import { appUrl, buildSubscriptionExpiryEmail, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
// Never cache — we always want fresh results when the scheduler pings this.
export const dynamic = "force-dynamic";

/**
 * Daily cron that warns employers whose candidate-database subscription
 * is about to expire (2 days out) or has already expired today.
 *
 * For each matching employer:
 *   - create an in-app notification (INVITE type is recycled here; if you
 *     want a distinct notification enum value like `EXPIRY_WARNING` add it
 *     to `NotificationType` in a follow-up migration).
 *   - fire a reminder email via MailerSend (no-op if key unset).
 *
 * Also flips `active` to false on expired subscriptions so the database
 * search gate starts rejecting those employers immediately.
 *
 * Auth: Vercel sets an `Authorization: Bearer <CRON_SECRET>` header on
 * scheduled invocations when the `CRON_SECRET` env var is defined. We
 * require it so the endpoint can't be called externally to spam emails.
 */
export async function GET(request: Request) {
  const context = createApiRequestContext(request, "/api/cron/subscription-expiry");

  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization") ?? "";
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const now = new Date();
    const in48h = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
    const in72h = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // 1. Flip expired subscriptions to inactive so the DB-search gate
    //    starts rejecting today.
    const expired = await prisma.employerSubscription.updateMany({
      where: {
        active: true,
        expiresAt: { lte: now },
      },
      data: { active: false },
    });

    // 2. Warn subscriptions expiring in the next 48–72h window so every
    //    subscription receives at most one warning (assuming the cron
    //    runs once per day). Candidates for the warning: expiresAt is in
    //    [now+24h, now+72h) so both 2-day-out and same-day cases are
    //    covered in back-to-back cron runs.
    const expiring = await prisma.employerSubscription.findMany({
      where: {
        active: true,
        expiresAt: { gte: in24h, lt: in72h },
      },
      select: {
        employerId: true,
        expiresAt: true,
        employer: {
          select: {
            billingEmail: true,
            contactName: true,
            user: { select: { id: true, email: true, fullName: true } },
          },
        },
      },
    });

    let notified = 0;
    for (const sub of expiring) {
      if (!sub.expiresAt) continue;
      const daysRemaining = Math.max(
        0,
        Math.round((sub.expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)),
      );
      const expiresAtLabel = sub.expiresAt.toLocaleDateString("he-IL", {
        dateStyle: "medium",
      });

      // In-app notification (recipient is the employer's owning user).
      const recipientUserId = sub.employer.user.id;
      await prisma.notification
        .create({
          data: {
            userId: recipientUserId,
            type: NotificationType.EXPIRY,
            title: `המנוי יפוג בעוד ${daysRemaining} ימים`,
            body: `לחידוש עד ${expiresAtLabel}, עברו לעמוד החיוב.`,
          },
        })
        .catch((err) => logApiError(context, err, { phase: "cron-notif" }));

      // Email reminder (best-effort).
      const recipientEmail =
        sub.employer.billingEmail?.trim() || sub.employer.user.email?.trim() || null;
      if (recipientEmail) {
        const mail = buildSubscriptionExpiryEmail({
          fullName: sub.employer.contactName ?? sub.employer.user.fullName ?? null,
          daysRemaining,
          expiresAtLabel,
          renewUrl: appUrl("/dashboard/employer/billing#subscription"),
        });
        await sendMail({
          to: { email: recipientEmail, name: sub.employer.contactName ?? null },
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        }).catch((err) => logApiError(context, err, { phase: "cron-mail" }));
      }
      notified += 1;
    }

    return NextResponse.json({
      ok: true,
      expiredDeactivated: expired.count,
      warned: notified,
      windowUntil: in48h.toISOString(),
    });
  } catch (error) {
    logApiError(context, error);
    return NextResponse.json({ error: "Internal" }, { status: 500 });
  }
}
