"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import {
  AD_SUBSCRIPTION_PACKAGES,
  CREDIT_PACKAGES,
  SUBSCRIPTION_PACKAGES,
} from "@/lib/billing-packages";

import CouponDialog from "../billing/CouponDialog";
import StripePaymentElementDialog from "./StripePaymentElementDialog";

export type PackageOrderType = "CREDITS" | "SUBSCRIPTION" | "AD_SUBSCRIPTION";

export type CompletedPackagePurchase = {
  orderType: PackageOrderType;
  packageCode: string;
  /** Ad duration the purchased credits are for (null for candidate-DB access). */
  adWeeks: number | null;
};

export function findPackage(orderType: PackageOrderType, packageCode: string) {
  return orderType === "CREDITS"
    ? CREDIT_PACKAGES.find((p) => p.code === packageCode)
    : orderType === "AD_SUBSCRIPTION"
      ? AD_SUBSCRIPTION_PACKAGES.find((p) => p.code === packageCode)
      : SUBSCRIPTION_PACKAGES.find((p) => p.code === packageCode);
}

export function useIlsFormatter() {
  const locale = useLocale();
  return useMemo(
    () =>
      new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-GB", {
        style: "currency",
        currency: "ILS",
        maximumFractionDigits: 0,
      }),
    [locale],
  );
}

/**
 * The full Buy → coupon → Stripe Payment Element flow shared by the
 * billing page and the in-dashboard purchase modal.
 *
 * Clicking Buy opens the coupon step (PRD §5.1) rather than going
 * straight to Stripe: the discount has to be known before the
 * PaymentIntent is created, because its amount is fixed at creation.
 *
 * Render `dialogs` somewhere in the caller's tree (outside any
 * transformed ancestor, since the dialogs are `position: fixed`).
 */
export function usePackageCheckout({
  onComplete,
  ariaLabel,
}: {
  onComplete: (purchase: CompletedPackagePurchase) => void;
  ariaLabel?: string;
}) {
  const t = useTranslations("employerBilling");
  const currencyFormatter = useIlsFormatter();
  const [buyingCode, setBuyingCode] = useState<string | null>(null);
  const [pendingPurchase, setPendingPurchase] = useState<{
    orderType: PackageOrderType;
    packageCode: string;
    priceIls: number;
  } | null>(null);
  const [checkoutClientSecret, setCheckoutClientSecret] = useState<string | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<"payment" | "subscription">("payment");
  const [checkoutAmountLabel, setCheckoutAmountLabel] = useState<string | null>(null);
  const inFlightRef = useRef<CompletedPackagePurchase | null>(null);

  const buy = useCallback((orderType: PackageOrderType, packageCode: string) => {
    const pkg = findPackage(orderType, packageCode);
    setPendingPurchase({ orderType, packageCode, priceIls: pkg?.priceIls ?? 0 });
  }, []);

  const startCheckout = useCallback(
    async (couponCode: string | null) => {
      if (!pendingPurchase) return;
      const { orderType, packageCode } = pendingPurchase;
      setPendingPurchase(null);
      setBuyingCode(packageCode);
      try {
        const res = await fetch("/api/payments/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderType,
            packageCode,
            ...(couponCode ? { couponCode } : {}),
          }),
        });
        const payload = (await res.json().catch(() => null)) as
          | {
              error?: string;
              clientSecret?: string;
              mode?: "payment" | "subscription";
              amountAgorot?: number;
            }
          | null;
        if (!res.ok || !payload?.clientSecret) {
          toast.error(payload?.error ?? t("toastCheckoutFailed"));
          return;
        }
        const pkg = findPackage(orderType, packageCode);
        // Prefer the server's amount — it is the discounted figure that
        // will actually be charged, and the package price is not.
        const amountIls =
          payload.amountAgorot != null ? payload.amountAgorot / 100 : (pkg?.priceIls ?? null);
        setCheckoutAmountLabel(amountIls != null ? currencyFormatter.format(amountIls) : null);
        setCheckoutMode(payload.mode ?? (orderType === "CREDITS" ? "payment" : "subscription"));
        inFlightRef.current = {
          orderType,
          packageCode,
          adWeeks: orderType === "SUBSCRIPTION" ? null : (pkg?.weeks ?? null),
        };
        setCheckoutClientSecret(payload.clientSecret);
      } catch {
        toast.error(t("toastCheckoutFailed"));
      } finally {
        setBuyingCode(null);
      }
    },
    [pendingPurchase, t, currencyFormatter],
  );

  const busy = Boolean(buyingCode || pendingPurchase || checkoutClientSecret);

  const dialogs = (
    <>
      {pendingPurchase ? (
        <CouponDialog
          open
          orderType={pendingPurchase.orderType}
          packageCode={pendingPurchase.packageCode}
          listPriceIls={pendingPurchase.priceIls}
          formatCurrency={(value) => currencyFormatter.format(value)}
          onCancel={() => setPendingPurchase(null)}
          onContinue={(couponCode) => void startCheckout(couponCode)}
        />
      ) : null}

      <StripePaymentElementDialog
        open={checkoutClientSecret !== null}
        clientSecret={checkoutClientSecret}
        mode={checkoutMode}
        amountLabel={checkoutAmountLabel}
        onClose={() => setCheckoutClientSecret(null)}
        onComplete={() => {
          const purchase = inFlightRef.current;
          inFlightRef.current = null;
          setCheckoutClientSecret(null);
          setCheckoutAmountLabel(null);
          if (purchase) onComplete(purchase);
        }}
        ariaLabel={ariaLabel ?? t("confirmPurchaseTitle")}
      />
    </>
  );

  return { buy, buyingCode, busy, dialogs, currencyFormatter };
}
