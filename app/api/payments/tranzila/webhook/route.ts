import { NextResponse } from "next/server";

import { createApiRequestContext, logApiError } from "@/lib/api-logger";
import {
  agorotToIls,
  findCreditPackage,
  findSubscriptionPackage,
} from "@/lib/billing-packages";
import { issueInvoice } from "@/lib/invoice";
import { appUrl, buildOrderReceiptEmail, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import {
  isSuccessfulTranzilaWebhook,
  parseTranzilaWebhookFields,
} from "@/lib/tranzila";

export const runtime = "nodejs";

/**
 * Tranzila notify callback — the authoritative event that flips an
 * order to COMPLETED and applies the package effect.
 *
 * Tranzila typically uses a GET with query params, but some terminals
 * configure a form-encoded POST. Accept both.
 *
 * Idempotency: re-entry is possible (Tranzila retries). If the order is
 * already COMPLETED we short-circuit and return 200 without re-applying
 * the effect.
 */

async function handle(searchParams: URLSearchParams, request: Request) {
  const context = createApiRequestContext(request, "/api/payments/tranzila/webhook");
  const fields = parseTranzilaWebhookFields(searchParams);

  if (!fields.orderId) {
    return NextResponse.json({ error: "Missing orderid" }, { status: 400 });
  }

  try {
    const order = await (prisma as any).paymentOrder.findUnique({
      where: { id: fields.orderId },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Idempotent: no-op on retries after completion.
    if (order.status === "COMPLETED") {
      return NextResponse.json({ ok: true, alreadyCompleted: true });
    }

    if (!isSuccessfulTranzilaWebhook(fields.raw)) {
      await (prisma as any).paymentOrder.update({
        where: { id: order.id },
        data: {
          status: "FAILED",
          providerData: fields.raw,
        },
      });
      return NextResponse.json({ ok: true, status: "FAILED" });
    }

    // Apply the package effect inside a transaction so the order flip
    // and the subscription/credit update succeed or fail together.
    await prisma.$transaction(async (tx: any) => {
      if (order.orderType === "CREDITS") {
        const pkg = findCreditPackage(order.packageCode);
        if (!pkg) throw new Error(`Unknown credit package: ${order.packageCode}`);
        // Ensure the subscription row exists (legacy employers may have
        // been created without one).
        await tx.employerSubscription.upsert({
          where: { employerId: order.employerId },
          create: {
            employerId: order.employerId,
            active: true,
            planType: "BASIC",
            tokensRemaining: pkg.ads,
            durationWeeks: pkg.weeks,
          },
          update: {
            tokensRemaining: { increment: pkg.ads },
            durationWeeks: pkg.weeks,
          },
        });
      } else if (order.orderType === "SUBSCRIPTION") {
        const pkg = findSubscriptionPackage(order.packageCode);
        if (!pkg) throw new Error(`Unknown subscription package: ${order.packageCode}`);
        // Extend expiry: start from whichever is later — now, or the
        // existing expiry — so renewals stack cleanly.
        const now = new Date();
        const existing = await tx.employerSubscription.findUnique({
          where: { employerId: order.employerId },
          select: { expiresAt: true },
        });
        const base =
          existing?.expiresAt && existing.expiresAt > now ? existing.expiresAt : now;
        const expiresAt = new Date(base.getTime() + pkg.weeks * 7 * 24 * 60 * 60 * 1000);
        await tx.employerSubscription.upsert({
          where: { employerId: order.employerId },
          create: {
            employerId: order.employerId,
            active: true,
            planType: "BASIC",
            tokensRemaining: 0,
            durationWeeks: pkg.weeks,
            expiresAt,
          },
          update: {
            active: true,
            durationWeeks: pkg.weeks,
            expiresAt,
          },
        });
      }

      await tx.paymentOrder.update({
        where: { id: order.id },
        data: {
          status: "COMPLETED",
          providerIndex: fields.index,
          providerData: fields.raw,
          completedAt: new Date(),
        },
      });
    });

    // After-commit side-effects — these must not roll the order back if
    // they fail. Invoice issuance + receipt email are fire-and-forget:
    // if Green Invoice is offline the order still completed successfully
    // and the employer keeps their credits/subscription.
    void issueInvoiceAndSendReceipt(order.id).catch((err) =>
      logApiError(context, err, { phase: "post-complete-sideeffects", orderId: order.id }),
    );

    return NextResponse.json({ ok: true, status: "COMPLETED" });
  } catch (error) {
    logApiError(context, error, { orderId: fields.orderId });
    return NextResponse.json({ error: "Internal" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  return handle(searchParams, request);
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  let searchParams: URLSearchParams;
  if (contentType.includes("application/x-www-form-urlencoded")) {
    const body = await request.text();
    searchParams = new URLSearchParams(body);
  } else {
    searchParams = new URL(request.url).searchParams;
  }
  return handle(searchParams, request);
}

/**
 * After the order is marked COMPLETED, attempt to issue a tax invoice via
 * Green Invoice and email a receipt to the billing contact. Both steps
 * are best-effort and logged — never throw, never roll back the order.
 */
async function issueInvoiceAndSendReceipt(orderId: string): Promise<void> {
  const order = await (prisma as any).paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      employer: {
        select: {
          companyName: true,
          billingEmail: true,
          billingAddress: true,
          businessIdValue: true,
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
  const billingEmail =
    order.employer?.billingEmail?.trim() || order.user?.email?.trim() || null;

  // 1. Green Invoice (soft-fails if no credentials).
  let invoiceUrl: string | null = null;
  const invoiceResult = await issueInvoice({
    paymentOrderId: order.id,
    amountIls,
    description: `${packageLabel} · ${order.id}`,
    customer: {
      name: customerName,
      email: billingEmail,
      taxId: order.employer?.businessIdValue ?? null,
      address: order.employer?.billingAddress ?? null,
    },
  });
  if (invoiceResult.issued && invoiceResult.providerInvoiceId) {
    try {
      const saved = await (prisma as any).invoice.create({
        data: {
          paymentOrderId: order.id,
          provider: "GREEN_INVOICE",
          providerInvoiceId: invoiceResult.providerInvoiceId,
          number: invoiceResult.number ?? null,
          downloadUrl: invoiceResult.downloadUrl ?? null,
        },
        select: { downloadUrl: true },
      });
      invoiceUrl = saved.downloadUrl ?? null;
    } catch (err) {
      console.error("[invoice] Failed to persist invoice row", err);
    }
  }

  // 2. Receipt email to the billing contact (no-op if MailerSend unset).
  if (billingEmail) {
    const receipt = buildOrderReceiptEmail({
      fullName: order.employer?.contactName ?? order.user?.fullName ?? null,
      orderType: order.orderType,
      packageLabel,
      amountIls,
      orderId: order.id,
      billingUrl: appUrl("/dashboard/employer/billing"),
      invoiceUrl,
    });
    await sendMail({
      to: { email: billingEmail, name: customerName },
      subject: receipt.subject,
      html: receipt.html,
      text: receipt.text,
    });
  }
}

function resolvePackageLabel(orderType: "CREDITS" | "SUBSCRIPTION", code: string): string {
  if (orderType === "CREDITS") {
    const pkg = findCreditPackage(code);
    return pkg ? `${pkg.ads} ads × ${pkg.weeks} weeks` : code;
  }
  const pkg = findSubscriptionPackage(code);
  return pkg ? `${pkg.weeks} weeks candidate-database subscription` : code;
}
