import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  agorotToIls,
  findAdSubscriptionPackage,
  findCreditPackage,
  findSubscriptionPackage,
} from "@/lib/billing-packages";
import { consumeCoupon } from "@/lib/coupons";
import { appUrl, buildOrderReceiptEmail, sendMail } from "@/lib/mail";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

/**
 * Stripe webhook — source of truth for everything billing. Handles:
 *
 *   payment_intent.succeeded         — one-time CREDITS payment cleared.
 *                                      Grant credits to the bucket and
 *                                      flip the order COMPLETED.
 *
 *   invoice.paid                     — subscription invoice paid. On the
 *                                      first invoice (order still
 *                                      PENDING) this sets up the
 *                                      AdSubscription / EmployerSubscription
 *                                      row and grants the first cycle's
 *                                      credits via applyOrderCompletion.
 *                                      On subsequent invoices it resets
 *                                      the monthly bucket to adsPerCycle
 *                                      (unused credits do NOT roll over)
 *                                      and bumps `lastChargedAt`.
 *
 *   invoice.payment_failed           — recurring charge failed. Zero out
 *                                      the matching monthly bucket and
 *                                      flag `lastFailedAt`. Stripe's
 *                                      own retry/dunning decides when
 *                                      to ultimately cancel.
 *
 *   customer.subscription.deleted    — Stripe ended the subscription
 *                                      (manual cancel, final retry
 *                                      failure, etc.). Flip our row
 *                                      `active: false` and zero the
 *                                      matching monthly bucket.
 *
 *   checkout.session.completed       — legacy path kept as a safety net
 *                                      for any in-flight Embedded
 *                                      Checkout sessions created before
 *                                      we migrated to Payment Element.
 *                                      Routes through the same
 *                                      applyOrderCompletion grant.
 *
 * Every handler is idempotent: Stripe may deliver the same event twice
 * and applyOrderCompletion short-circuits when the order is COMPLETED.
 */

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/payments/stripe/webhook");
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !webhookSecret) {
    return jsonError(context, 400, "Missing Stripe webhook signature or secret.");
  }

  const stripe = getStripe();
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (err) {
    logApiError(context, err, { phase: "signature-verification" });
    return jsonError(context, 400, "Invalid signature.");
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        // Legacy path — kept for any in-flight Embedded Checkout sessions
        // created before we migrated to Payment Element. New flows go
        // through payment_intent.succeeded / customer.subscription.created.
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "payment_intent.succeeded":
        await handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent);
        break;
      case "invoice.paid":
        await handleInvoicePaid(event.data.object as Stripe.Invoice);
        break;
      case "invoice.payment_failed":
        await handleInvoiceFailed(event.data.object as Stripe.Invoice);
        break;
      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      default:
        // Unhandled event types are fine — Stripe delivers many.
        break;
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    logApiError(context, err, { phase: "event-handler", type: event.type });
    // Return 500 so Stripe retries. Idempotency in each handler keeps
    // retries safe.
    return NextResponse.json({ error: "handler-failed" }, { status: 500 });
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId ?? session.client_reference_id ?? null;
  if (!orderId) return;
  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id ?? null;
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;
  const invoiceId =
    typeof session.invoice === "string"
      ? session.invoice
      : session.invoice?.id ?? null;
  await applyOrderCompletion({
    orderId,
    providerIndex: paymentIntentId,
    providerData: { sessionId: session.id, subscriptionId, invoiceId },
    stripeSubscriptionId: subscriptionId,
    invoiceForReceipt: invoiceId,
  });
}

async function handlePaymentIntentSucceeded(intent: Stripe.PaymentIntent) {
  const orderId = intent.metadata?.orderId ?? null;
  // Only one-time CREDITS PaymentIntents carry metadata.orderId — we
  // set it explicitly when creating the intent. Subscription invoices
  // also raise payment_intent.succeeded, but those PaymentIntents are
  // auto-created by Stripe without our metadata, so we short-circuit
  // here and let handleInvoicePaid drive the subscription path.
  if (!orderId) return;
  const invoiceRef = (intent as unknown as { invoice?: string | { id: string } | null })
    .invoice;
  const invoiceId =
    typeof invoiceRef === "string" ? invoiceRef : invoiceRef?.id ?? null;
  await applyOrderCompletion({
    orderId,
    providerIndex: intent.id,
    providerData: { paymentIntentId: intent.id, invoiceId },
    stripeSubscriptionId: null,
    invoiceForReceipt: invoiceId,
  });
}

type OrderCompletionInput = {
  orderId: string;
  providerIndex: string | null;
  providerData: Record<string, unknown>;
  /** Subscription id to persist on AdSubscription / EmployerSubscription. */
  stripeSubscriptionId: string | null;
  /** Stripe Invoice id to look up for the branded receipt email. */
  invoiceForReceipt: string | null;
};

/**
 * Idempotent grant — credits the employer, flips the order to COMPLETED,
 * and fires the branded receipt. Safe to call multiple times for the
 * same orderId (the COMPLETED guard short-circuits repeats).
 */
async function applyOrderCompletion(input: OrderCompletionInput): Promise<void> {
  const order = await (prisma as any).paymentOrder.findUnique({
    where: { id: input.orderId },
  });
  if (!order) return;
  if (order.status === "COMPLETED") return; // idempotent

  await prisma.$transaction(async (tx: any) => {
    if (order.orderType === "CREDITS") {
      const pkg = findCreditPackage(order.packageCode);
      if (!pkg) throw new Error(`Unknown credit package: ${order.packageCode}`);
      const bucketKey = pkg.weeks === 2 ? "postsTwoWeekOneTime" : "postsFourWeekOneTime";
      await tx.employerSubscription.upsert({
        where: { employerId: order.employerId },
        create: {
          employerId: order.employerId,
          active: true,
          planType: "BASIC",
          tokensRemaining: pkg.ads,
          durationWeeks: pkg.weeks,
          [bucketKey]: pkg.ads,
        },
        update: {
          tokensRemaining: { increment: pkg.ads },
          durationWeeks: pkg.weeks,
          [bucketKey]: { increment: pkg.ads },
        },
      });
    } else if (order.orderType === "AD_SUBSCRIPTION") {
      const pkg = findAdSubscriptionPackage(order.packageCode);
      if (!pkg) throw new Error(`Unknown ad-subscription package: ${order.packageCode}`);
      const bucketKey = pkg.weeks === 2 ? "postsTwoWeekMonthly" : "postsFourWeekMonthly";
      await tx.employerSubscription.upsert({
        where: { employerId: order.employerId },
        create: {
          employerId: order.employerId,
          active: true,
          planType: "BASIC",
          tokensRemaining: pkg.ads,
          durationWeeks: pkg.weeks,
          [bucketKey]: pkg.ads,
        },
        update: {
          tokensRemaining: { increment: pkg.ads },
          durationWeeks: pkg.weeks,
          [bucketKey]: { increment: pkg.ads },
        },
      });
      const now = new Date();
      // Initialize the nextRenewalAt — Stripe will invoice on its own
      // cadence; we keep this field for our own UI / audit.
      const next = new Date(now);
      next.setUTCMonth(next.getUTCMonth() + 1);
      await tx.adSubscription.upsert({
        where: { employerId: order.employerId },
        create: {
          employerId: order.employerId,
          packageCode: pkg.code,
          adsPerCycle: pkg.ads,
          adDurationWeeks: pkg.weeks,
          priceAgorot: order.amountAgorot,
          active: true,
          stripeSubscriptionId: input.stripeSubscriptionId,
          nextRenewalAt: next,
          lastChargedAt: now,
        },
        update: {
          packageCode: pkg.code,
          adsPerCycle: pkg.ads,
          adDurationWeeks: pkg.weeks,
          priceAgorot: order.amountAgorot,
          active: true,
          stripeSubscriptionId: input.stripeSubscriptionId,
          nextRenewalAt: next,
          lastChargedAt: now,
          lastFailedAt: null,
        },
      });
    } else if (order.orderType === "SUBSCRIPTION") {
      const pkg = findSubscriptionPackage(order.packageCode);
      if (!pkg) throw new Error(`Unknown subscription package: ${order.packageCode}`);
      const now = new Date();
      // Recurring Stripe sub — `expiresAt` covers the current billing
      // cycle and is extended by `invoice.paid` events going forward.
      const expiresAt = new Date(now.getTime() + pkg.weeks * 7 * 24 * 60 * 60 * 1000);
      await tx.employerSubscription.upsert({
        where: { employerId: order.employerId },
        create: {
          employerId: order.employerId,
          active: true,
          planType: "BASIC",
          tokensRemaining: 0,
          durationWeeks: pkg.weeks,
          expiresAt,
          stripeDbSubscriptionId: input.stripeSubscriptionId,
        },
        update: {
          active: true,
          durationWeeks: pkg.weeks,
          expiresAt,
          stripeDbSubscriptionId: input.stripeSubscriptionId,
        },
      });
    }

    await tx.paymentOrder.update({
      where: { id: order.id },
      data: {
        status: "COMPLETED",
        providerIndex: input.providerIndex,
        providerData: input.providerData as any,
        completedAt: new Date(),
      },
    });

    // PRD §5.2: the *first successful* redemption consumes the coupon —
    // hence here, on payment success, rather than at checkout. Inside the
    // same transaction as the COMPLETED flip, so a coupon can never be
    // burnt by an order that later rolls back.
    if (order.couponId && order.couponCode) {
      const consumed = await consumeCoupon(
        {
          couponId: order.couponId,
          couponCode: order.couponCode,
          employerId: order.employerId,
          paymentOrderId: order.id,
          packageCode: order.packageCode,
          originalAmountAgorot: order.originalAmountAgorot ?? order.amountAgorot,
          discountPercent: order.discountPercent ?? 0,
          finalAmountAgorot: order.amountAgorot,
          isSubscription: order.orderType !== "CREDITS",
        },
        tx,
      );

      // Lost the race against another checkout using the same code. The
      // charge has already gone through, so this is not reversible here —
      // it is logged loudly for reconciliation instead. Should be
      // vanishingly rare: codes are single-use and issued to one employer.
      if (!consumed) {
        console.error(
          "[stripe-webhook] coupon was already consumed by another order",
          { orderId: order.id, couponCode: order.couponCode },
        );
      }
    }
  });

  // Post-commit side-effect: our own branded receipt email. Stripe
  // also auto-emails its own hosted invoice; we link to that invoice
  // PDF from inside our branded email so the employer gets one
  // coherent Clever-branded mail with the "Download invoice" button.
  // Failure here doesn't roll the order back.
  const stripeInvoiceUrl = await fetchStripeInvoiceUrlById(input.invoiceForReceipt);
  void sendClevertReceipt(order.id, stripeInvoiceUrl).catch(() => undefined);
}

/**
 * Stripe API 2026-04-22 ("Dahlia") moved `invoice.subscription` into
 * `invoice.parent.subscription_details.subscription`. Older accounts
 * still expose the top-level field. Try both shapes.
 */
function resolveInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const raw = invoice as unknown as {
    subscription?: string | { id: string } | null;
    parent?: {
      subscription_details?: {
        subscription?: string | { id: string } | null;
      } | null;
    } | null;
  };
  const fromLegacy = raw.subscription;
  if (fromLegacy) {
    return typeof fromLegacy === "string" ? fromLegacy : fromLegacy.id ?? null;
  }
  const fromParent = raw.parent?.subscription_details?.subscription ?? null;
  if (fromParent) {
    return typeof fromParent === "string" ? fromParent : fromParent.id ?? null;
  }
  return null;
}

/**
 * Resolve the hosted invoice URL Stripe generated for this purchase.
 * - Subscriptions → first-cycle Invoice id is on `subscription.latest_invoice`.
 * - One-time PaymentIntents → no Stripe-side invoice (we don't ask
 *   Stripe to create one for PaymentIntents); returns null and our
 *   branded receipt sends without a "Download invoice" link.
 * Returns null if Stripe hasn't finalized the invoice yet (rare race)
 * or no invoice id was passed in.
 */
async function fetchStripeInvoiceUrlById(
  invoiceId: string | null,
): Promise<string | null> {
  if (!invoiceId) return null;
  try {
    const stripe = getStripe();
    const inv = await stripe.invoices.retrieve(invoiceId);
    return inv.hosted_invoice_url ?? inv.invoice_pdf ?? null;
  } catch {
    return null;
  }
}

async function handleInvoicePaid(invoice: Stripe.Invoice) {
  const subscriptionId = resolveInvoiceSubscriptionId(invoice);
  if (!subscriptionId) return;

  // First-cycle subscription invoice: Stripe creates the subscription
  // in `incomplete` state and only flips it to `active` once this
  // invoice is paid. That means our PaymentOrder is still PENDING and
  // the AdSubscription / EmployerSubscription row hasn't been created
  // yet — applyOrderCompletion sets it up here. The COMPLETED guard
  // makes the call a no-op on every subsequent renewal invoice.
  const stripe = getStripe();
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const orderId = subscription.metadata?.orderId ?? null;
    if (orderId) {
      const invoiceId =
        (invoice as unknown as { id?: string | null }).id ?? null;
      await applyOrderCompletion({
        orderId,
        providerIndex: subscriptionId,
        providerData: { subscriptionId, invoiceId },
        stripeSubscriptionId: subscriptionId,
        invoiceForReceipt: invoiceId,
      });
    }
  } catch (err) {
    // Subscription retrieval failures shouldn't block renewal-bucket
    // logic below — log and continue.
    // eslint-disable-next-line no-console
    console.warn("[stripe-webhook] subscription retrieve failed", err);
  }

  // Two recurring subscription kinds share this event channel:
  //   1. Monthly ad subscription (AdSubscription row) → reset bucket.
  //   2. Candidate-DB subscription (EmployerSubscription row keyed by
  //      stripeDbSubscriptionId) → extend `expiresAt` to the next
  //      billing period.
  const adSub = (await (prisma as any).adSubscription.findUnique({
    where: { stripeSubscriptionId: subscriptionId },
  })) as {
    id: string;
    employerId: string;
    adsPerCycle: number;
    adDurationWeeks: number;
  } | null;

  if (adSub) {
    const bucketKey =
      adSub.adDurationWeeks === 2 ? "postsTwoWeekMonthly" : "postsFourWeekMonthly";
    await prisma.$transaction(async (tx: any) => {
      const current = await tx.employerSubscription.findUnique({
        where: { employerId: adSub.employerId },
        select: {
          postsTwoWeekOneTime: true,
          postsTwoWeekMonthly: true,
          postsFourWeekOneTime: true,
          postsFourWeekMonthly: true,
        },
      });
      const next = {
        postsTwoWeekOneTime: current?.postsTwoWeekOneTime ?? 0,
        postsTwoWeekMonthly: current?.postsTwoWeekMonthly ?? 0,
        postsFourWeekOneTime: current?.postsFourWeekOneTime ?? 0,
        postsFourWeekMonthly: current?.postsFourWeekMonthly ?? 0,
      };
      next[bucketKey as keyof typeof next] = adSub.adsPerCycle;
      const total =
        next.postsTwoWeekOneTime +
        next.postsTwoWeekMonthly +
        next.postsFourWeekOneTime +
        next.postsFourWeekMonthly;
      await tx.employerSubscription.update({
        where: { employerId: adSub.employerId },
        data: {
          [bucketKey]: adSub.adsPerCycle,
          tokensRemaining: total,
          durationWeeks: adSub.adDurationWeeks,
        },
      });

      const now = new Date();
      const renewAt = new Date(now);
      renewAt.setUTCMonth(renewAt.getUTCMonth() + 1);
      await tx.adSubscription.update({
        where: { id: adSub.id },
        data: {
          lastChargedAt: now,
          lastFailedAt: null,
          nextRenewalAt: renewAt,
          active: true,
        },
      });
    });
    return;
  }

  // Candidate-database subscription path. Extend expiresAt by the
  // billing period (use the invoice's period.end if Stripe gives it,
  // else default to 1 month).
  const dbSub = (await (prisma as any).employerSubscription.findUnique({
    where: { stripeDbSubscriptionId: subscriptionId },
    select: { id: true, employerId: true, durationWeeks: true },
  })) as {
    id: string;
    employerId: string;
    durationWeeks: number;
  } | null;
  if (!dbSub) return;

  const periodEnd = (invoice as unknown as { period_end?: number }).period_end;
  const expiresAt = periodEnd
    ? new Date(periodEnd * 1000)
    : new Date(Date.now() + dbSub.durationWeeks * 7 * 24 * 60 * 60 * 1000);
  await (prisma as any).employerSubscription.update({
    where: { employerId: dbSub.employerId },
    data: { active: true, expiresAt },
  });
}

async function handleInvoiceFailed(invoice: Stripe.Invoice) {
  const subscriptionId = resolveInvoiceSubscriptionId(invoice);
  if (!subscriptionId) return;

  const adSub = (await (prisma as any).adSubscription.findUnique({
    where: { stripeSubscriptionId: subscriptionId },
  })) as {
    id: string;
    employerId: string;
    adDurationWeeks: number;
  } | null;

  if (adSub) {
    const bucketKey =
      adSub.adDurationWeeks === 2 ? "postsTwoWeekMonthly" : "postsFourWeekMonthly";
    await prisma.$transaction(async (tx: any) => {
      const current = await tx.employerSubscription.findUnique({
        where: { employerId: adSub.employerId },
        select: {
          postsTwoWeekOneTime: true,
          postsTwoWeekMonthly: true,
          postsFourWeekOneTime: true,
          postsFourWeekMonthly: true,
        },
      });
      const next = {
        postsTwoWeekOneTime: current?.postsTwoWeekOneTime ?? 0,
        postsTwoWeekMonthly: current?.postsTwoWeekMonthly ?? 0,
        postsFourWeekOneTime: current?.postsFourWeekOneTime ?? 0,
        postsFourWeekMonthly: current?.postsFourWeekMonthly ?? 0,
      };
      next[bucketKey as keyof typeof next] = 0;
      const total =
        next.postsTwoWeekOneTime +
        next.postsTwoWeekMonthly +
        next.postsFourWeekOneTime +
        next.postsFourWeekMonthly;
      await tx.employerSubscription.update({
        where: { employerId: adSub.employerId },
        data: { [bucketKey]: 0, tokensRemaining: total },
      });
      await tx.adSubscription.update({
        where: { id: adSub.id },
        data: { lastFailedAt: new Date() },
      });
    });
    return;
  }

  // Candidate-DB subscription path: don't immediately revoke access on
  // a failed charge — Stripe retries on its own dunning schedule. We
  // only flip inactive when Stripe ultimately cancels the subscription
  // (handleSubscriptionDeleted).

  // Tell the employer their charge failed. PRD §3.4 — in-app always,
  // email default-on. We resolve the employer either from the adSub
  // we already loaded (job-posting plan) or from the EmployerSubscription
  // (candidate-DB plan).
  let notifyEmployerId: string | null = null;
  // `adSub` is null in this branch because the early-return above
  // already handled that case — narrow it manually so TS keeps the
  // employer-DB-sub lookup path live.
  const adSubAfter = adSub as { employerId: string } | null;
  if (adSubAfter) {
    notifyEmployerId = adSubAfter.employerId;
  } else {
    const dbSub = await prisma.employerSubscription.findFirst({
      where: { stripeDbSubscriptionId: subscriptionId },
      select: { employerId: true },
    });
    notifyEmployerId = dbSub?.employerId ?? null;
  }

  if (notifyEmployerId) {
    const employer = await prisma.employerProfile.findUnique({
      where: { id: notifyEmployerId },
      select: { userId: true },
    });
    if (employer?.userId) {
      const amountIls =
        typeof invoice.amount_due === "number"
          ? agorotToIls(invoice.amount_due)
          : null;
      await notify(employer.userId, {
        type: "PAYMENT_FAILED",
        title: "התשלום לא עבר",
        body: amountIls != null
          ? `ניסיון החיוב האחרון על ₪${amountIls.toLocaleString("he-IL")} נכשל.`
          : "ניסיון החיוב האחרון נכשל.",
        data: { amountIls },
      }).catch((err) => console.error("[stripe] payment_failed notify error", err));
    }
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const adSub = (await (prisma as any).adSubscription.findUnique({
    where: { stripeSubscriptionId: subscription.id },
  })) as {
    id: string;
    employerId: string;
    adDurationWeeks: number;
  } | null;

  if (adSub) {
    const bucketKey =
      adSub.adDurationWeeks === 2 ? "postsTwoWeekMonthly" : "postsFourWeekMonthly";
    await prisma.$transaction(async (tx: any) => {
      const current = await tx.employerSubscription.findUnique({
        where: { employerId: adSub.employerId },
        select: {
          postsTwoWeekOneTime: true,
          postsTwoWeekMonthly: true,
          postsFourWeekOneTime: true,
          postsFourWeekMonthly: true,
        },
      });
      const next = {
        postsTwoWeekOneTime: current?.postsTwoWeekOneTime ?? 0,
        postsTwoWeekMonthly: current?.postsTwoWeekMonthly ?? 0,
        postsFourWeekOneTime: current?.postsFourWeekOneTime ?? 0,
        postsFourWeekMonthly: current?.postsFourWeekMonthly ?? 0,
      };
      next[bucketKey as keyof typeof next] = 0;
      const total =
        next.postsTwoWeekOneTime +
        next.postsTwoWeekMonthly +
        next.postsFourWeekOneTime +
        next.postsFourWeekMonthly;
      await tx.employerSubscription.update({
        where: { employerId: adSub.employerId },
        data: { [bucketKey]: 0, tokensRemaining: total },
      });
      await tx.adSubscription.update({
        where: { id: adSub.id },
        data: { active: false },
      });
    });
    return;
  }

  // Candidate-DB subscription cancelled / final-retry-failed → revoke
  // access. The DB row is keyed by stripeDbSubscriptionId on
  // EmployerSubscription itself.
  const dbSub = (await (prisma as any).employerSubscription.findUnique({
    where: { stripeDbSubscriptionId: subscription.id },
    select: { id: true, employerId: true },
  })) as { id: string; employerId: string } | null;
  if (!dbSub) return;
  await (prisma as any).employerSubscription.update({
    where: { employerId: dbSub.employerId },
    data: { active: false, expiresAt: new Date() },
  });
}

async function sendClevertReceipt(
  orderId: string,
  stripeInvoiceUrl: string | null,
): Promise<void> {
  const order = await (prisma as any).paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      employer: {
        select: {
          companyName: true,
          billingEmail: true,
          contactName: true,
        },
      },
      user: { select: { email: true, fullName: true } },
    },
  });
  if (!order) return;

  const amountIls = agorotToIls(order.amountAgorot);
  const packageLabel = resolvePackageLabel(order.orderType, order.packageCode);
  const customerName =
    order.employer?.companyName?.trim() ||
    order.employer?.contactName?.trim() ||
    order.user?.fullName?.trim() ||
    "Customer";
  const billingEmail = order.employer?.billingEmail?.trim() || order.user?.email?.trim() || null;

  if (!billingEmail) return;

  const receipt = buildOrderReceiptEmail({
    fullName: order.employer?.contactName ?? order.user?.fullName ?? null,
    orderType: order.orderType,
    packageLabel,
    amountIls,
    orderId: order.id,
    billingUrl: appUrl("/dashboard/employer/billing"),
    invoiceUrl: stripeInvoiceUrl,
  });
  await sendMail({
    to: { email: billingEmail, name: customerName },
    subject: receipt.subject,
    html: receipt.html,
    text: receipt.text,
  });

  // In-app receipt row so the purchase shows in the notification bell,
  // consistent with PAYMENT_FAILED. Email above is the detailed receipt;
  // this notify() is in-app only (PAYMENT_SUCCESS buildEmail returns null).
  if (order.userId) {
    await notify(order.userId, {
      type: "PAYMENT_SUCCESS",
      title: "התשלום התקבל בהצלחה",
      body: `הרכישה הושלמה: ${packageLabel}`,
    }).catch((err) => console.error("[webhook] payment-success notify failed", err));
  }
}

function resolvePackageLabel(
  orderType: "CREDITS" | "SUBSCRIPTION" | "AD_SUBSCRIPTION",
  code: string,
): string {
  if (orderType === "CREDITS") {
    const pkg = findCreditPackage(code);
    return pkg ? `${pkg.ads} posts × ${pkg.weeks} weeks` : code;
  }
  if (orderType === "AD_SUBSCRIPTION") {
    const pkg = findAdSubscriptionPackage(code);
    return pkg ? `${pkg.ads} posts × ${pkg.weeks} weeks — monthly plan` : code;
  }
  const pkg = findSubscriptionPackage(code);
  return pkg ? `${pkg.weeks} weeks candidate-database subscription` : code;
}
