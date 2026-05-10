"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { toast } from "sonner";

import {
  AD_SUBSCRIPTION_PACKAGES,
  CREDIT_PACKAGES,
} from "@/lib/billing-packages";
import { runAutoPublishAfterPayment } from "@/lib/auto-publish-runner";

import {
  AdSubscriptionPackageCard,
  CreditPackageCard,
  POPULAR_MONTHLY_ADS,
  POPULAR_ONE_TIME_ADS,
  buildPerAdBaseline,
  buildStrikethrough,
  computeSavingsPercent,
} from "./PostPackageCards";
import StripePaymentElementDialog from "./StripePaymentElementDialog";
import HelpHint from "@/app/components/HelpHint";

type Props = {
  open: boolean;
  durationWeeks: 2 | 4;
  onClose: () => void;
};

/**
 * Inline paywall shown when an employer tries to publish but has no
 * matching post credit. Renders the same plan cards as the billing
 * page, scoped to the duration the publish attempt needed. Buying
 * here triggers a Stripe Checkout redirect; the auto-publish intent
 * the parent already saved fires after the user returns with credits.
 */
export default function BuyPostsDialog({ open, durationWeeks, onClose }: Props) {
  const t = useTranslations("employerBilling");
  const tAds = useTranslations("employerAds");
  const locale = useLocale();
  const [purchaseType, setPurchaseType] = useState<"oneTime" | "monthly">("oneTime");
  const [buyingCode, setBuyingCode] = useState<string | null>(null);
  const [checkoutClientSecret, setCheckoutClientSecret] = useState<string | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<"payment" | "subscription">("payment");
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

  const creditPerAdBaseline = useMemo(() => buildPerAdBaseline(CREDIT_PACKAGES), []);

  const buy = async (orderType: "CREDITS" | "AD_SUBSCRIPTION", packageCode: string) => {
    setBuyingCode(packageCode);
    try {
      const res = await fetch("/api/payments/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderType, packageCode }),
      });
      const payload = (await res.json().catch(() => null)) as
        | { error?: string; clientSecret?: string; mode?: "payment" | "subscription" }
        | null;
      if (!res.ok || !payload?.clientSecret) {
        toast.error(payload?.error ?? t("toastCheckoutFailed"));
        return;
      }
      const pkg =
        orderType === "CREDITS"
          ? CREDIT_PACKAGES.find((p) => p.code === packageCode)
          : AD_SUBSCRIPTION_PACKAGES.find((p) => p.code === packageCode);
      setCheckoutAmountLabel(pkg ? currencyFormatter.format(pkg.priceIls) : null);
      setCheckoutMode(payload.mode ?? (orderType === "CREDITS" ? "payment" : "subscription"));
      setCheckoutClientSecret(payload.clientSecret);
    } catch {
      toast.error(t("toastCheckoutFailed"));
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
      aria-labelledby="buy-posts-dialog-title"
      onClick={() => {
        if (!buyingCode) onClose();
      }}
    >
      <div
        className={`flex h-full w-full flex-col overflow-hidden bg-white shadow-xl transition-all duration-200 ease-out sm:h-auto sm:max-h-[90vh] sm:max-w-5xl sm:rounded-2xl ${visible ? "opacity-100 sm:scale-100 sm:translate-y-0" : "opacity-0 sm:scale-95 sm:translate-y-2"
          }`}
        dir="rtl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h3
              id="buy-posts-dialog-title"
              className="text-lg font-semibold text-slate-900"
            >
              {tAds("buyPostsDialogTitle")}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {tAds("needCreditsBody", { weeks: durationWeeks })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(buyingCode)}
            className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            aria-label={tAds("needCreditsLater")}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative inline-block pt-3">
              <HelpHint
                hint={t("purchaseTypeTooltip")}
                className="absolute -top-1 end-0 z-10"
              />
              <div
                className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
                role="group"
                aria-label={t("purchaseTypeGroupAria")}
              >
                <button
                  type="button"
                  onClick={() => setPurchaseType("oneTime")}
                  aria-pressed={purchaseType === "oneTime"}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${purchaseType === "oneTime"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {t("purchaseTypeOneTime")}
                </button>
                <button
                  type="button"
                  onClick={() => setPurchaseType("monthly")}
                  aria-pressed={purchaseType === "monthly"}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${purchaseType === "monthly"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {t("purchaseTypeMonthly")}
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              {durationWeeks === 4 ? t("duration4Weeks") : t("duration2Weeks")}
            </p>
          </div>

          {(() => {
            const isOneTime = purchaseType === "oneTime";
            const allPackages = isOneTime
              ? CREDIT_PACKAGES.filter((pkg) => pkg.weeks === durationWeeks)
              : AD_SUBSCRIPTION_PACKAGES.filter((pkg) => pkg.weeks === durationWeeks);
            const popularAds = isOneTime ? POPULAR_ONE_TIME_ADS : POPULAR_MONTHLY_ADS;

            const renderCard = (pkg: (typeof allPackages)[number], isPopular: boolean) => {
              const priceLabel = currencyFormatter.format(pkg.priceIls);
              const perAdLabel = t("perAdPrice", {
                price: currencyFormatter.format(Math.round(pkg.priceIls / pkg.ads)),
              });
              const cardClass = "w-[220px] flex-shrink-0";
              if (isOneTime) {
                return (
                  <CreditPackageCard
                    key={pkg.code}
                    pkg={pkg as (typeof CREDIT_PACKAGES)[number]}
                    priceLabel={priceLabel}
                    perAdLabel={perAdLabel}
                    strikethroughLabel={buildStrikethrough(
                      creditPerAdBaseline,
                      pkg.ads,
                      pkg.weeks,
                      pkg.priceIls,
                      currencyFormatter.format.bind(currencyFormatter),
                    )}
                    savingsPercent={computeSavingsPercent(
                      creditPerAdBaseline,
                      pkg.ads,
                      pkg.weeks,
                      pkg.priceIls,
                    )}
                    popular={isPopular}
                    popularLabel={t("popularBadge")}
                    loading={buyingCode === pkg.code}
                    disabled={Boolean(buyingCode)}
                    onBuy={() => void buy("CREDITS", pkg.code)}
                    labelBuy={t("buyCredits")}
                    labelUnits={(n: number, w: number) =>
                      t("creditsPackageSummary", { ads: n, weeks: w })
                    }
                    savingsLabel={(percent: number) => t("savingsBadge", { percent })}
                    className={cardClass}
                  />
                );
              }
              return (
                <AdSubscriptionPackageCard
                  key={pkg.code}
                  pkg={pkg as (typeof AD_SUBSCRIPTION_PACKAGES)[number]}
                  priceLabel={priceLabel}
                  perAdLabel={perAdLabel}
                  // Compare subscription bundles to the one-time price for the same
                  // ad count + duration so the saving the user gets vs. buying ads
                  // outright is what's shown — not the saving vs. the smallest
                  // subscription tier (which understated the value).
                  strikethroughLabel={buildStrikethrough(
                    creditPerAdBaseline,
                    pkg.ads,
                    pkg.weeks,
                    pkg.priceIls,
                    currencyFormatter.format.bind(currencyFormatter),
                  )}
                  savingsPercent={computeSavingsPercent(
                    creditPerAdBaseline,
                    pkg.ads,
                    pkg.weeks,
                    pkg.priceIls,
                  )}
                  popular={isPopular}
                  popularLabel={t("popularBadge")}
                  loading={buyingCode === pkg.code}
                  disabled={Boolean(buyingCode)}
                  onBuy={() => void buy("AD_SUBSCRIPTION", pkg.code)}
                  labelBuy={t("buyAdSubscription")}
                  labelUnits={(n: number, w: number) =>
                    t("adSubscriptionPackageSummary", { ads: n, weeks: w })
                  }
                  pricePerMonthLabel={t("perMonth")}
                  savingsLabel={(percent: number) => t("savingsBadge", { percent })}
                  className={cardClass}
                />
              );
            };

            return (
              <div className="mt-7 overflow-x-auto pb-2">
                <div className="flex items-stretch gap-4 min-w-max pt-3">
                  {allPackages.map((pkg) => renderCard(pkg, pkg.ads === popularAds))}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>

    <StripePaymentElementDialog
      open={checkoutClientSecret !== null}
      clientSecret={checkoutClientSecret}
      mode={checkoutMode}
      amountLabel={checkoutAmountLabel}
      onClose={() => setCheckoutClientSecret(null)}
      onComplete={() => {
        // Close both the checkout dialog and the paywall dialog, then
        // poll until the webhook credits the bucket and the queued job
        // goes live. We stay on the dashboard the whole time — no
        // navigation.
        setCheckoutClientSecret(null);
        setCheckoutAmountLabel(null);
        onClose();
        toast.success(t("toastPurchaseSuccess"));
        window.dispatchEvent(new Event("clever-billing-updated"));
        void (async () => {
          const result = await runAutoPublishAfterPayment();
          if (result === "published") {
            toast.success(t("toastAutoPublishSuccess"));
            window.dispatchEvent(new Event("clever-billing-updated"));
          } else if (result === "insufficient" || result === "publish-failed") {
            toast.error(t("toastAutoPublishFailed"));
          }
        })();
      }}
      ariaLabel={tAds("buyPostsDialogTitle")}
    />
    </>
  );
}
