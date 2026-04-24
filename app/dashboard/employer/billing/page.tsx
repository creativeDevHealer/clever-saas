"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, CircleDashed, CreditCard, Loader2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";

import {
  AD_SUBSCRIPTION_PACKAGES,
  CREDIT_PACKAGES,
  SUBSCRIPTION_PACKAGES,
  type AdSubscriptionPackage,
  type CreditPackage,
  type SubscriptionPackage,
} from "@/lib/billing-packages";
import ConfirmDialog from "@/app/dashboard/components/ConfirmDialog";
import {
  clearAutoPublishIntent,
  readAutoPublishIntent,
} from "@/lib/auto-publish";

type BillingState = {
  subscription: {
    active: boolean;
    planType: string;
    tokensRemaining: number;
    durationWeeks: number;
    expiresAt: string | null;
    postsTwoWeekOneTime?: number;
    postsTwoWeekMonthly?: number;
    postsFourWeekOneTime?: number;
    postsFourWeekMonthly?: number;
  } | null;
};

export default function EmployerBillingPage() {
  const t = useTranslations("employerBilling");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const [state, setState] = useState<BillingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [buyingCode, setBuyingCode] = useState<string | null>(null);
  // Pending purchase state — set when the employer clicks a Buy button,
  // cleared on cancel or after the Tranzila redirect kicks off. Drives
  // the confirmation dialog.
  const [pendingPurchase, setPendingPurchase] = useState<{
    orderType: "CREDITS" | "SUBSCRIPTION" | "AD_SUBSCRIPTION";
    packageCode: string;
    title: string;
    priceLabel: string;
  } | null>(null);
  const [creditsPurchaseType, setCreditsPurchaseType] = useState<"oneTime" | "monthly">("oneTime");
  const [creditsDurationWeeks, setCreditsDurationWeeks] = useState<2 | 4>(4);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/employer/billing", { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      const payload = (await res.json()) as BillingState;
      setState(payload);
    } catch {
      toast.error(t("toastLoadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Surface Stripe return-to-app outcomes from the redirect URL. On
  // success also fire the global event so the sidebar refetches the
  // post buckets (useful when the webhook landed while the user was
  // mid-redirect). After surfacing, strip the `purchase` query param
  // so a refresh / shared-link doesn't re-show the toast forever.
  useEffect(() => {
    const purchase = searchParams?.get("purchase");
    if (!purchase) return;
    if (purchase === "success") {
      toast.success(t("toastPurchaseSuccess"));
      window.dispatchEvent(new Event("clever-billing-updated"));
    } else if (purchase === "failure") {
      toast.error(t("toastPurchaseFailure"));
    }
    const params = new URLSearchParams(window.location.search);
    params.delete("purchase");
    params.delete("order");
    const nextQuery = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`,
    );
  }, [searchParams, t]);

  // Auto-publish the job the employer queued before this purchase.
  // Runs any time `state` updates on the billing page (initial load
  // and every billing-updated event refetch). Polls the webhook-fed
  // buckets until they reflect the purchase, then fires the publish
  // API call and clears the stored intent.
  useEffect(() => {
    if (!state?.subscription) return;
    const intent = readAutoPublishIntent();
    if (!intent) return;
    const sub = state.subscription;
    const totalForDuration =
      intent.durationWeeks === 2
        ? (sub.postsTwoWeekOneTime ?? 0) + (sub.postsTwoWeekMonthly ?? 0)
        : (sub.postsFourWeekOneTime ?? 0) + (sub.postsFourWeekMonthly ?? 0);
    if (totalForDuration <= 0) return;

    // We have credits now — clear the intent first to guarantee we
    // don't double-publish if the effect re-runs during the API round
    // trip, then fire the publish.
    clearAutoPublishIntent();
    void (async () => {
      try {
        const res = await fetch(`/api/jobs/${intent.jobId}/publish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ durationWeeks: intent.durationWeeks }),
        });
        if (res.ok) {
          toast.success(t("toastAutoPublishSuccess"));
          window.dispatchEvent(new Event("clever-billing-updated"));
        } else {
          const payload = (await res.json().catch(() => null)) as { error?: string } | null;
          toast.error(payload?.error ?? t("toastAutoPublishFailed"));
        }
      } catch {
        toast.error(t("toastAutoPublishFailed"));
      }
    })();
  }, [state, t]);

  // React to purchase/publish events from other pages by refetching
  // the subscription so the post-buckets table stays fresh.
  useEffect(() => {
    const handler = () => {
      void load();
    };
    window.addEventListener("clever-billing-updated", handler);
    return () => window.removeEventListener("clever-billing-updated", handler);
  }, [load]);

  const buy = useCallback(
    async (orderType: "CREDITS" | "SUBSCRIPTION" | "AD_SUBSCRIPTION", packageCode: string) => {
      setBuyingCode(packageCode);
      try {
        const res = await fetch("/api/payments/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderType, packageCode }),
        });
        const payload = (await res.json().catch(() => null)) as
          | { error?: string; redirectUrl?: string }
          | null;
        if (!res.ok || !payload?.redirectUrl) {
          toast.error(payload?.error ?? t("toastCheckoutFailed"));
          return;
        }
        // Stripe hosted checkout can't be iframed — full-page redirect.
        window.location.href = payload.redirectUrl;
      } catch {
        toast.error(t("toastCheckoutFailed"));
      } finally {
        setBuyingCode(null);
      }
    },
    [t],
  );

  const sub = state?.subscription ?? null;
  const subscriptionActive = Boolean(sub?.active && sub?.expiresAt && new Date(sub.expiresAt) > new Date());
  const tokensRemaining = sub?.tokensRemaining ?? 0;
  const postBuckets = {
    postsTwoWeekOneTime: sub?.postsTwoWeekOneTime ?? 0,
    postsTwoWeekMonthly: sub?.postsTwoWeekMonthly ?? 0,
    postsFourWeekOneTime: sub?.postsFourWeekOneTime ?? 0,
    postsFourWeekMonthly: sub?.postsFourWeekMonthly ?? 0,
  };
  const subExpiresAt = sub?.expiresAt ? new Date(sub.expiresAt) : null;

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "en-GB", { dateStyle: "medium" }),
    [locale],
  );
  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-GB", {
        style: "currency",
        currency: "ILS",
        maximumFractionDigits: 0,
      }),
    [locale],
  );

  // Per-ad baseline = smallest pack's per-ad price (per duration + type).
  // Used to produce a strikethrough "before discount" label on bigger
  // packs, highlighting how much buying a larger tier saves the employer.
  const creditPerAdBaseline = useMemo(() => {
    const map = new Map<number, number>();
    for (const weeks of [2, 4]) {
      const smallest = CREDIT_PACKAGES.filter((p) => p.weeks === weeks)
        .reduce<CreditPackage | null>(
          (acc, p) => (acc === null || p.ads < acc.ads ? p : acc),
          null,
        );
      if (smallest) map.set(weeks, smallest.priceIls / smallest.ads);
    }
    return map;
  }, []);
  const adSubscriptionPerAdBaseline = useMemo(() => {
    const map = new Map<number, number>();
    for (const weeks of [2, 4]) {
      const smallest = AD_SUBSCRIPTION_PACKAGES.filter((p) => p.weeks === weeks)
        .reduce<AdSubscriptionPackage | null>(
          (acc, p) => (acc === null || p.ads < acc.ads ? p : acc),
          null,
        );
      if (smallest) map.set(weeks, smallest.priceIls / smallest.ads);
    }
    return map;
  }, []);

  const buildStrikethrough = (
    baseline: Map<number, number>,
    ads: number,
    weeks: number,
    actualPrice: number,
  ): string | null => {
    const perAd = baseline.get(weeks);
    if (!perAd) return null;
    const projected = Math.round(perAd * ads);
    if (projected <= actualPrice) return null;
    return currencyFormatter.format(projected);
  };

  const computeSavingsPercent = (
    baseline: Map<number, number>,
    ads: number,
    weeks: number,
    actualPrice: number,
  ): number | null => {
    const perAd = baseline.get(weeks);
    if (!perAd) return null;
    const projected = Math.round(perAd * ads);
    if (projected <= actualPrice) return null;
    return Math.round(((projected - actualPrice) / projected) * 100);
  };

  // Highlight the "popular" tier — the middle ad-count for the
  // selected purchase type. For one-time that's 5 posts, for monthly
  // that's 8 ads. Picking the middle gives social proof to the most
  // common buying decision.
  const popularOneTimeAds = 5;
  const popularMonthlyAds = 8;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-6 md:py-8" dir="rtl">
      <header className="text-right">
        <h1 className="text-xl font-semibold text-slate-900">{t("pageTitle")}</h1>
        <p className="mt-1 text-sm text-slate-600">{t("pageSubtitle")}</p>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
        </div>
      ) : (
        <>
          {/* Credits */}
          <section id="credits" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{t("creditsTitle")}</h2>
                <p className="mt-1 text-sm text-slate-600">{t("creditsSubtitle")}</p>
              </div>
              <div className="rounded-xl bg-[#EEF1FF] p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t("creditsRemainingLabel")}
                </p>
                <table className="text-xs text-slate-700">
                  <thead>
                    <tr className="text-slate-500">
                      <th className="px-2 py-1 text-right font-medium"></th>
                      <th className="px-3 py-1 text-center font-medium">{t("postsColOneTime")}</th>
                      <th className="px-3 py-1 text-center font-medium">{t("postsColMonthly")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-[#2146f5]/15">
                      <td className="px-2 py-1 text-right font-medium text-slate-500">{t("postsRowTwoWeeks")}</td>
                      <td className="px-3 py-1 text-center text-base font-bold text-[#2146f5]">{postBuckets.postsTwoWeekOneTime}</td>
                      <td className="px-3 py-1 text-center text-base font-bold text-[#2146f5]">{postBuckets.postsTwoWeekMonthly}</td>
                    </tr>
                    <tr className="border-t border-[#2146f5]/15">
                      <td className="px-2 py-1 text-right font-medium text-slate-500">{t("postsRowFourWeeks")}</td>
                      <td className="px-3 py-1 text-center text-base font-bold text-[#2146f5]">{postBuckets.postsFourWeekOneTime}</td>
                      <td className="px-3 py-1 text-center text-base font-bold text-[#2146f5]">{postBuckets.postsFourWeekMonthly}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div
                className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
                role="group"
                aria-label={t("purchaseTypeGroupAria")}
              >
                <button
                  type="button"
                  onClick={() => setCreditsPurchaseType("oneTime")}
                  aria-pressed={creditsPurchaseType === "oneTime"}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${creditsPurchaseType === "oneTime"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {t("purchaseTypeOneTime")}
                </button>
                <button
                  type="button"
                  onClick={() => setCreditsPurchaseType("monthly")}
                  aria-pressed={creditsPurchaseType === "monthly"}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${creditsPurchaseType === "monthly"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {t("purchaseTypeMonthly")}
                </button>
              </div>

              <div
                className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
                role="group"
                aria-label={t("durationGroupAria")}
              >
                <button
                  type="button"
                  onClick={() => setCreditsDurationWeeks(4)}
                  aria-pressed={creditsDurationWeeks === 4}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${creditsDurationWeeks === 4
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {t("duration4Weeks")}
                </button>
                <button
                  type="button"
                  onClick={() => setCreditsDurationWeeks(2)}
                  aria-pressed={creditsDurationWeeks === 2}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${creditsDurationWeeks === 2
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {t("duration2Weeks")}
                </button>
              </div>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {creditsPurchaseType === "oneTime"
                ? CREDIT_PACKAGES.filter((pkg) => pkg.weeks === creditsDurationWeeks).map((pkg) => (
                  <CreditPackageCard
                    key={pkg.code}
                    pkg={pkg}
                    priceLabel={currencyFormatter.format(pkg.priceIls)}
                    perAdLabel={t("perAdPrice", { price: currencyFormatter.format(Math.round(pkg.priceIls / pkg.ads)) })}
                    strikethroughLabel={buildStrikethrough(creditPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls)}
                    savingsPercent={computeSavingsPercent(creditPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls)}
                    popular={pkg.ads === popularOneTimeAds}
                    popularLabel={t("popularBadge")}
                    loading={buyingCode === pkg.code}
                    disabled={Boolean(buyingCode)}
                    onBuy={() => setPendingPurchase({
                      orderType: "CREDITS",
                      packageCode: pkg.code,
                      title: t("creditsPackageSummary", { ads: pkg.ads, weeks: pkg.weeks }),
                      priceLabel: currencyFormatter.format(pkg.priceIls),
                    })}
                    labelBuy={t("buyCredits")}
                    labelUnits={(n: number, w: number) => t("creditsPackageSummary", { ads: n, weeks: w })}
                    savingsLabel={(percent: number) => t("savingsBadge", { percent })}
                  />
                ))
                : AD_SUBSCRIPTION_PACKAGES.filter((pkg) => pkg.weeks === creditsDurationWeeks).map((pkg) => (
                  <AdSubscriptionPackageCard
                    key={pkg.code}
                    pkg={pkg}
                    priceLabel={currencyFormatter.format(pkg.priceIls)}
                    perAdLabel={t("perAdPrice", { price: currencyFormatter.format(Math.round(pkg.priceIls / pkg.ads)) })}
                    strikethroughLabel={buildStrikethrough(adSubscriptionPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls)}
                    savingsPercent={computeSavingsPercent(adSubscriptionPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls)}
                    popular={pkg.ads === popularMonthlyAds}
                    popularLabel={t("popularBadge")}
                    loading={buyingCode === pkg.code}
                    disabled={Boolean(buyingCode)}
                    onBuy={() => setPendingPurchase({
                      orderType: "AD_SUBSCRIPTION",
                      packageCode: pkg.code,
                      title: t("adSubscriptionPackageSummary", { ads: pkg.ads, weeks: pkg.weeks }),
                      priceLabel: t("adSubscriptionPriceMonthly", { price: currencyFormatter.format(pkg.priceIls) }),
                    })}
                    labelBuy={t("buyAdSubscription")}
                    labelUnits={(n: number, w: number) => t("adSubscriptionPackageSummary", { ads: n, weeks: w })}
                    pricePerMonthLabel={t("perMonth")}
                    savingsLabel={(percent: number) => t("savingsBadge", { percent })}
                  />
                ))}
            </div>
          </section>

          {/* Subscription */}
          <section id="subscription" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{t("subscriptionTitle")}</h2>
                <p className="mt-1 text-sm text-slate-600">{t("subscriptionSubtitle")}</p>
              </div>
              <div
                className={`rounded-xl px-4 py-3 text-right ${subscriptionActive ? "bg-emerald-50" : "bg-slate-100"}`}
              >
                <p className="flex items-center justify-end gap-1 text-xs font-medium text-slate-500">
                  {subscriptionActive ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden />
                  ) : (
                    <CircleDashed className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  )}
                  {subscriptionActive ? t("subscriptionActive") : t("subscriptionInactive")}
                </p>
                {subExpiresAt ? (
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {t("subscriptionExpiresOn", { date: dateFormatter.format(subExpiresAt) })}
                  </p>
                ) : null}
              </div>
            </div>

            {!subscriptionActive ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                {t("subscriptionLockedHint")}
              </div>
            ) : null}

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {SUBSCRIPTION_PACKAGES.map((pkg) => (
                <SubscriptionPackageCard
                  key={pkg.code}
                  pkg={pkg}
                  priceLabel={currencyFormatter.format(pkg.priceIls)}
                  loading={buyingCode === pkg.code}
                  disabled={Boolean(buyingCode)}
                  onBuy={() => setPendingPurchase({
                    orderType: "SUBSCRIPTION",
                    packageCode: pkg.code,
                    title: t("subscriptionPackageSummary", { weeks: pkg.weeks }),
                    priceLabel: currencyFormatter.format(pkg.priceIls),
                  })}
                  labelBuy={subscriptionActive ? t("renewSubscription") : t("buySubscription")}
                  labelUnits={(w: number) => t("subscriptionPackageSummary", { weeks: w })}
                />
              ))}
            </div>
          </section>
        </>
      )}

      <ConfirmDialog
        open={pendingPurchase !== null}
        title={t("confirmPurchaseTitle")}
        body={
          pendingPurchase
            ? t("confirmPurchaseBody", {
                title: pendingPurchase.title,
                price: pendingPurchase.priceLabel,
              })
            : ""
        }
        confirmLabel={t("confirmPurchaseCta")}
        cancelLabel={t("confirmPurchaseCancel")}
        submitting={Boolean(buyingCode)}
        onConfirm={() => {
          const target = pendingPurchase;
          if (!target) return;
          setPendingPurchase(null);
          void buy(target.orderType, target.packageCode);
        }}
        onCancel={() => setPendingPurchase(null)}
      />

    </div>
  );
}

function CreditPackageCard({
  pkg,
  priceLabel,
  perAdLabel,
  strikethroughLabel,
  savingsPercent,
  popular,
  popularLabel,
  loading,
  disabled,
  onBuy,
  labelBuy,
  labelUnits,
  savingsLabel,
}: {
  pkg: CreditPackage;
  priceLabel: string;
  perAdLabel: string;
  strikethroughLabel: string | null;
  savingsPercent: number | null;
  popular: boolean;
  popularLabel: string;
  loading: boolean;
  disabled: boolean;
  onBuy: () => void;
  labelBuy: string;
  labelUnits: (ads: number, weeks: number) => string;
  savingsLabel: (percent: number) => string;
}) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl border bg-white p-5 transition shadow-sm hover:shadow-md ${popular
        ? "border-[#2146f5] ring-2 ring-[#2146f5]/20"
        : "border-slate-200 hover:border-[#2146f5]/40"
        }`}
    >
      {popular ? (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center whitespace-nowrap rounded-full bg-[#2146f5] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
          {popularLabel}
        </span>
      ) : null}
      <p className="text-sm font-semibold text-slate-900">{labelUnits(pkg.ads, pkg.weeks)}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{perAdLabel}</p>
      <div className="mt-auto pt-5">
        {strikethroughLabel ? (
          <div className="flex items-baseline gap-2">
            <p className="text-xs font-medium text-slate-400 line-through">{strikethroughLabel}</p>
            {savingsPercent !== null ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                {savingsLabel(savingsPercent)}
              </span>
            ) : null}
          </div>
        ) : null}
        <p className="text-3xl font-bold text-[#2146f5]">{priceLabel}</p>
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        className={`mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer ${popular
          ? "bg-[#2146f5] text-white hover:brightness-110"
          : "border border-[#2146f5] bg-white text-[#2146f5] hover:bg-[#EEF1FF]"
          }`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
        {labelBuy}
      </button>
    </div>
  );
}

function AdSubscriptionPackageCard({
  pkg,
  priceLabel,
  perAdLabel,
  strikethroughLabel,
  savingsPercent,
  popular,
  popularLabel,
  loading,
  disabled,
  onBuy,
  labelBuy,
  labelUnits,
  pricePerMonthLabel,
  savingsLabel,
}: {
  pkg: AdSubscriptionPackage;
  priceLabel: string;
  perAdLabel: string;
  strikethroughLabel: string | null;
  savingsPercent: number | null;
  popular: boolean;
  popularLabel: string;
  loading: boolean;
  disabled: boolean;
  onBuy: () => void;
  labelBuy: string;
  labelUnits: (ads: number, weeks: number) => string;
  pricePerMonthLabel: string;
  savingsLabel: (percent: number) => string;
}) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl border bg-white p-5 transition shadow-sm hover:shadow-md ${popular
        ? "border-[#2146f5] ring-2 ring-[#2146f5]/20"
        : "border-slate-200 hover:border-[#2146f5]/40"
        }`}
    >
      {popular ? (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center whitespace-nowrap rounded-full bg-[#2146f5] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
          {popularLabel}
        </span>
      ) : null}
      <p className="text-sm font-semibold text-slate-900">{labelUnits(pkg.ads, pkg.weeks)}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{perAdLabel}</p>
      <div className="mt-auto pt-5">
        {strikethroughLabel ? (
          <div className="flex items-baseline gap-2">
            <p className="text-xs font-medium text-slate-400 line-through">{strikethroughLabel}</p>
            {savingsPercent !== null ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                {savingsLabel(savingsPercent)}
              </span>
            ) : null}
          </div>
        ) : null}
        <p className="text-3xl font-bold text-[#2146f5]">{priceLabel}</p>
        <p className="mt-0.5 text-[11px] font-medium text-slate-500">{pricePerMonthLabel}</p>
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        className={`mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer ${popular
          ? "bg-[#2146f5] text-white hover:brightness-110"
          : "border border-[#2146f5] bg-white text-[#2146f5] hover:bg-[#EEF1FF]"
          }`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
        {labelBuy}
      </button>
    </div>
  );
}

function SubscriptionPackageCard({
  pkg,
  priceLabel,
  loading,
  disabled,
  onBuy,
  labelBuy,
  labelUnits,
}: {
  pkg: SubscriptionPackage;
  priceLabel: string;
  loading: boolean;
  disabled: boolean;
  onBuy: () => void;
  labelBuy: string;
  labelUnits: (weeks: number) => string;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-[#2146f5]/40">
      <p className="text-sm font-semibold text-slate-900">{labelUnits(pkg.weeks)}</p>
      <p className="mt-auto pt-4 text-2xl font-bold text-[#2146f5]">{priceLabel}</p>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#2146f5] px-4 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
        {labelBuy}
      </button>
    </div>
  );
}

