"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, CircleDashed, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  AD_SUBSCRIPTION_PACKAGES,
  CREDIT_PACKAGES,
  SUBSCRIPTION_PACKAGES,
} from "@/lib/billing-packages";
import ConfirmDialog from "@/app/dashboard/components/ConfirmDialog";
import {
  clearAutoPublishIntent,
  readAutoPublishIntent,
} from "@/lib/auto-publish";
import {
  AdSubscriptionPackageCard,
  CreditPackageCard,
  POPULAR_MONTHLY_ADS,
  POPULAR_ONE_TIME_ADS,
  SubscriptionPackageCard,
  buildPerAdBaseline,
  buildStrikethrough,
  computeSavingsPercent,
} from "../components/PostPackageCards";
import StripeEmbeddedCheckoutDialog from "../components/StripeEmbeddedCheckoutDialog";
import HelpHint from "../components/HelpHint";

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
  const [checkoutClientSecret, setCheckoutClientSecret] = useState<string | null>(null);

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
          | { error?: string; clientSecret?: string }
          | null;
        if (!res.ok || !payload?.clientSecret) {
          toast.error(payload?.error ?? t("toastCheckoutFailed"));
          return;
        }
        setCheckoutClientSecret(payload.clientSecret);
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

  const creditPerAdBaseline = useMemo(() => buildPerAdBaseline(CREDIT_PACKAGES), []);
  const adSubscriptionPerAdBaseline = useMemo(
    () => buildPerAdBaseline(AD_SUBSCRIPTION_PACKAGES),
    [],
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-4 sm:px-6 sm:py-6 md:py-8" dir="rtl">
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
          <section id="credits" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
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

            <div className="mt-5 flex flex-wrap items-center gap-5">
              <div className="relative inline-block pt-3">
                <HelpHint
                  hint={t("purchaseTypeTooltip")}
                  className="absolute -top-1 left-0 z-10"
                />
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
              </div>

              <div className="relative inline-block pt-3">
                <HelpHint
                  hint={t("durationTooltip")}
                  className="absolute -top-1 left-0 z-10"
                />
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
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {creditsPurchaseType === "oneTime"
                ? CREDIT_PACKAGES.filter((pkg) => pkg.weeks === creditsDurationWeeks).map((pkg) => (
                  <CreditPackageCard
                    key={pkg.code}
                    pkg={pkg}
                    priceLabel={currencyFormatter.format(pkg.priceIls)}
                    perAdLabel={t("perAdPrice", { price: currencyFormatter.format(Math.round(pkg.priceIls / pkg.ads)) })}
                    strikethroughLabel={buildStrikethrough(creditPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls, currencyFormatter.format.bind(currencyFormatter))}
                    savingsPercent={computeSavingsPercent(creditPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls)}
                    popular={pkg.ads === POPULAR_ONE_TIME_ADS}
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
                    strikethroughLabel={buildStrikethrough(adSubscriptionPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls, currencyFormatter.format.bind(currencyFormatter))}
                    savingsPercent={computeSavingsPercent(adSubscriptionPerAdBaseline, pkg.ads, pkg.weeks, pkg.priceIls)}
                    popular={pkg.ads === POPULAR_MONTHLY_ADS}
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
          <section id="subscription" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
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

      <StripeEmbeddedCheckoutDialog
        open={checkoutClientSecret !== null}
        clientSecret={checkoutClientSecret}
        onClose={() => setCheckoutClientSecret(null)}
        onComplete={() => {
          setCheckoutClientSecret(null);
          toast.success(t("toastPurchaseSuccess"));
          // The existing state-watcher effect will fire the queued
          // publish (if any) once the refetch reflects new credits.
          window.dispatchEvent(new Event("clever-billing-updated"));
        }}
        ariaLabel={t("confirmPurchaseTitle")}
      />
    </div>
  );
}


