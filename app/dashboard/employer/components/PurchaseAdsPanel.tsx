"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { InfoCircle } from "@/lib/iconsax";

import { AD_SUBSCRIPTION_PACKAGES, CREDIT_PACKAGES } from "@/lib/billing-packages";
import HelpHint from "@/app/components/HelpHint";

import {
  AdSubscriptionPackageCard,
  CreditPackageCard,
  POPULAR_MONTHLY_ADS,
  POPULAR_ONE_TIME_ADS,
  buildPerAdBaseline,
  buildStrikethrough,
  computeSavingsPercent,
} from "./PostPackageCards";
import type { PackageOrderType } from "./usePackageCheckout";

export type AdPurchaseType = "oneTime" | "monthly";
export type AdDurationWeeks = 2 | 4;

type Props = {
  purchaseType: AdPurchaseType;
  onPurchaseTypeChange: (value: AdPurchaseType) => void;
  durationWeeks: AdDurationWeeks;
  onDurationWeeksChange: (value: AdDurationWeeks) => void;
  buyingCode: string | null;
  disabled?: boolean;
  onBuy: (orderType: PackageOrderType, packageCode: string) => void;
  formatCurrency: (value: number) => string;
  /**
   * "page" — the billing page (wide; one row of cards on desktop).
   * "modal" — the purchase dialog (narrower; cards wrap into rows).
   */
  variant?: "page" | "modal";
};

/**
 * The "Purchase ads" content — purchase-type toggle (one-time / monthly),
 * ad-duration toggle (2 weeks / 1 month), validity explanation, and the
 * package cards. Rendered by the billing page and by `BuyPostsDialog`
 * so both show exactly the same options and prices. Checkout itself is
 * driven by the caller (see `usePackageCheckout`).
 */
export default function PurchaseAdsPanel({
  purchaseType,
  onPurchaseTypeChange,
  durationWeeks,
  onDurationWeeksChange,
  buyingCode,
  disabled,
  onBuy,
  formatCurrency,
  variant = "page",
}: Props) {
  const t = useTranslations("employerBilling");
  const creditPerAdBaseline = useMemo(() => buildPerAdBaseline(CREDIT_PACKAGES), []);
  const isModal = variant === "modal";
  const cardsDisabled = Boolean(buyingCode) || Boolean(disabled);

  const visiblePackages =
    purchaseType === "oneTime"
      ? CREDIT_PACKAGES.filter((pkg) => pkg.weeks === durationWeeks)
      : AD_SUBSCRIPTION_PACKAGES.filter((pkg) => pkg.weeks === durationWeeks);

  const pillClass = (active: boolean) =>
    `rounded-full px-7 py-3 text-sm font-semibold transition cursor-pointer sm:px-4 sm:py-1.5 sm:text-xs ${active
      ? "bg-white text-slate-900 shadow-sm"
      : "text-slate-600 hover:text-slate-900"
    }`;

  return (
    <div>
      {/* Centred on mobile (where toggles are the most prominent
          control on the screen) and right-aligned on sm+ where they
          share a row with other controls. Pill buttons get bumped
          ~2x on mobile so they're easier to tap. */}
      <div className="flex flex-wrap items-center justify-center gap-5 sm:justify-start">
        <div className="relative inline-block pt-3">
          <HelpHint hint={t("purchaseTypeTooltip")} className="absolute -top-1 end-0 z-10" />
          <div
            className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
            role="group"
            aria-label={t("purchaseTypeGroupAria")}
          >
            <button
              type="button"
              onClick={() => onPurchaseTypeChange("oneTime")}
              aria-pressed={purchaseType === "oneTime"}
              className={pillClass(purchaseType === "oneTime")}
            >
              {t("purchaseTypeOneTime")}
            </button>
            <button
              type="button"
              onClick={() => onPurchaseTypeChange("monthly")}
              aria-pressed={purchaseType === "monthly"}
              className={pillClass(purchaseType === "monthly")}
            >
              {t("purchaseTypeMonthly")}
            </button>
          </div>
        </div>

        <div className="relative inline-block pt-3">
          <HelpHint hint={t("durationTooltip")} className="absolute -top-1 end-0 z-10" />
          <div
            className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
            role="group"
            aria-label={t("durationGroupAria")}
          >
            <button
              type="button"
              onClick={() => onDurationWeeksChange(4)}
              aria-pressed={durationWeeks === 4}
              className={pillClass(durationWeeks === 4)}
            >
              {t("duration4Weeks")}
            </button>
            <button
              type="button"
              onClick={() => onDurationWeeksChange(2)}
              aria-pressed={durationWeeks === 2}
              className={pillClass(durationWeeks === 2)}
            >
              {t("duration2Weeks")}
            </button>
          </div>
        </div>
      </div>

      {/* Validity: how long each ad runs once published, and how long the
          purchased credits / subscription stay usable. */}
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
        <InfoCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#2146f5]" aria-hidden />
        <span>
          {purchaseType === "oneTime"
            ? t("validityOneTime", { weeks: durationWeeks })
            : t("validityMonthly", { weeks: durationWeeks })}
        </span>
      </p>

      <div
        className={
          isModal
            ? "mt-7 grid grid-cols-2 gap-3 pt-3 sm:grid-cols-3"
            : "mt-7 grid grid-cols-2 gap-3 pt-3 sm:grid-cols-3 lg:grid-cols-[var(--lg-cols)]"
        }
        style={
          isModal
            ? undefined
            : { ["--lg-cols" as string]: `repeat(${visiblePackages.length}, minmax(0, 1fr))` }
        }
      >
        {purchaseType === "oneTime"
          ? CREDIT_PACKAGES.filter((pkg) => pkg.weeks === durationWeeks).map((pkg) => (
            <CreditPackageCard
              key={pkg.code}
              pkg={pkg}
              priceLabel={formatCurrency(pkg.priceIls)}
              perAdLabel={t("perAdPrice", { price: formatCurrency(Math.round(pkg.priceIls / pkg.ads)) })}
              strikethroughLabel={buildStrikethrough(creditPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls, formatCurrency)}
              savingsPercent={computeSavingsPercent(creditPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls)}
              popular={pkg.ads === POPULAR_ONE_TIME_ADS}
              popularLabel={t("popularBadge")}
              loading={buyingCode === pkg.code}
              disabled={cardsDisabled}
              onBuy={() => onBuy("CREDITS", pkg.code)}
              labelBuy={t("buyCredits")}
              labelUnits={(n: number, w: number) => t("creditsPackageSummary", { ads: n, weeks: w })}
              savingsLabel={(percent: number) => t("savingsBadge", { percent })}
            />
          ))
          : AD_SUBSCRIPTION_PACKAGES.filter((pkg) => pkg.weeks === durationWeeks).map((pkg) => (
            <AdSubscriptionPackageCard
              key={pkg.code}
              pkg={pkg}
              priceLabel={formatCurrency(pkg.priceIls)}
              perAdLabel={t("perAdPrice", { price: formatCurrency(Math.round(pkg.priceIls / pkg.ads)) })}
              // Compare subscription bundles to the one-time price for the same
              // ad count + duration so the saving the user gets vs. buying ads
              // outright is what's shown — not the saving vs. the smallest
              // subscription tier (which understated the value).
              strikethroughLabel={buildStrikethrough(creditPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls, formatCurrency)}
              savingsPercent={computeSavingsPercent(creditPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls)}
              popular={pkg.ads === POPULAR_MONTHLY_ADS}
              popularLabel={t("popularBadge")}
              loading={buyingCode === pkg.code}
              disabled={cardsDisabled}
              onBuy={() => onBuy("AD_SUBSCRIPTION", pkg.code)}
              labelBuy={t("buyAdSubscription")}
              labelUnits={(n: number, w: number) => t("adSubscriptionPackageSummary", { ads: n, weeks: w })}
              pricePerMonthLabel={t("perMonth")}
              savingsLabel={(percent: number) => t("savingsBadge", { percent })}
            />
          ))}
      </div>
    </div>
  );
}
