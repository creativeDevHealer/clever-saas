"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { toast } from "sonner";

import { SUBSCRIPTION_PACKAGES } from "@/lib/billing-packages";

import { SubscriptionPackageCard } from "./PostPackageCards";
import StripePaymentElementDialog from "./StripePaymentElementDialog";

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * Focused paywall dialog for the Candidate Database subscription.
 * Shows just the three `SUBSCRIPTION_PACKAGES` (1-week / 1-month /
 * 3-month) so the employer doesn't have to navigate to the full
 * billing page to activate access. Buy → Stripe Embedded Checkout.
 */
export default function BuySubscriptionDialog({ open, onClose }: Props) {
  const t = useTranslations("employerSearch");
  const tBilling = useTranslations("employerBilling");
  const locale = useLocale();
  const [buyingCode, setBuyingCode] = useState<string | null>(null);
  const [checkoutClientSecret, setCheckoutClientSecret] = useState<string | null>(null);
  const [checkoutAmountLabel, setCheckoutAmountLabel] = useState<string | null>(null);
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), 200);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !buyingCode) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, buyingCode, onClose]);

  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-GB", {
        style: "currency",
        currency: "ILS",
        maximumFractionDigits: 0,
      }),
    [locale],
  );

  const buy = async (packageCode: string) => {
    setBuyingCode(packageCode);
    try {
      const res = await fetch("/api/payments/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderType: "SUBSCRIPTION", packageCode }),
      });
      const payload = (await res.json().catch(() => null)) as
        | { error?: string; clientSecret?: string }
        | null;
      if (!res.ok || !payload?.clientSecret) {
        toast.error(payload?.error ?? tBilling("toastCheckoutFailed"));
        return;
      }
      const pkg = SUBSCRIPTION_PACKAGES.find((p) => p.code === packageCode);
      setCheckoutAmountLabel(pkg ? currencyFormatter.format(pkg.priceIls) : null);
      setCheckoutClientSecret(payload.clientSecret);
    } catch {
      toast.error(tBilling("toastCheckoutFailed"));
    } finally {
      setBuyingCode(null);
    }
  };

  if (!mounted) return null;

  return (
    <>
      <div
        className={`fixed inset-0 z-[70] flex items-stretch justify-center bg-slate-900/55 transition-opacity duration-200 ease-out sm:items-center sm:p-4 ${visible ? "opacity-100" : "opacity-0"
          }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-subscription-dialog-title"
        onClick={() => {
          if (!buyingCode) onClose();
        }}
      >
        <div
          className={`flex h-full w-full flex-col overflow-hidden bg-white shadow-xl transition-all duration-200 ease-out sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-2xl ${visible ? "opacity-100 sm:scale-100 sm:translate-y-0" : "opacity-0 sm:scale-95 sm:translate-y-2"
            }`}
          dir="rtl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <h3
                id="buy-subscription-dialog-title"
                className="text-lg font-semibold text-slate-900"
              >
                {t("paywallDialogTitle")}
              </h3>
              <p className="mt-1 text-sm text-slate-600">{t("paywallDialogSubtitle")}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(buyingCode)}
              className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              aria-label={tBilling("checkoutDialogClose")}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6">
            <div className="grid gap-3 sm:grid-cols-3">
              {SUBSCRIPTION_PACKAGES.map((pkg) => (
                <SubscriptionPackageCard
                  key={pkg.code}
                  pkg={pkg}
                  priceLabel={currencyFormatter.format(pkg.priceIls)}
                  loading={buyingCode === pkg.code}
                  disabled={Boolean(buyingCode)}
                  onBuy={() => void buy(pkg.code)}
                  labelBuy={tBilling("buySubscription")}
                  labelUnits={(weeks: number) => tBilling("subscriptionPackageSummary", { weeks })}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <StripePaymentElementDialog
        open={checkoutClientSecret !== null}
        clientSecret={checkoutClientSecret}
        mode="subscription"
        amountLabel={checkoutAmountLabel}
        onClose={() => setCheckoutClientSecret(null)}
        onComplete={() => {
          setCheckoutClientSecret(null);
          setCheckoutAmountLabel(null);
          onClose();
          toast.success(tBilling("toastPurchaseSuccess"));
          window.dispatchEvent(new Event("clever-billing-updated"));
        }}
        ariaLabel={t("paywallDialogTitle")}
      />
    </>
  );
}
