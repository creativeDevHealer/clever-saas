"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Status, TickCircle } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { SUBSCRIPTION_PACKAGES } from "@/lib/billing-packages";
import {
  clearAutoPublishIntent,
  readAutoPublishIntent,
} from "@/lib/auto-publish";
import { useSession } from "../../components/SessionProvider";
import {
  invalidateCachedJson,
  peekCachedJson,
  primeCachedJson,
} from "../../components/use-cached-json";
import { SubscriptionPackageCard } from "../components/PostPackageCards";
import PurchaseAdsPanel from "../components/PurchaseAdsPanel";
import { usePackageCheckout } from "../components/usePackageCheckout";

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

const BILLING_URL = "/api/employer/billing";

export default function EmployerBillingPage() {
  const t = useTranslations("employerBilling");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const session = useSession();
  const cacheUserId = session?.user.id ?? null;
  // Revisits render the last loaded billing data immediately (client
  // cache) and refresh it in the background.
  const [state, setState] = useState<BillingState | null>(
    () => peekCachedJson<BillingState>(cacheUserId, BILLING_URL) ?? null,
  );
  // True once `state` comes from a request made by this page instance —
  // the auto-publish below must never act on a cached (possibly outdated)
  // balance.
  const [stateIsLive, setStateIsLive] = useState(false);
  const [loading, setLoading] = useState(() => state === null);
  const hasStateRef = useRef(state !== null);
  const [creditsPurchaseType, setCreditsPurchaseType] = useState<"oneTime" | "monthly">("oneTime");
  const [creditsDurationWeeks, setCreditsDurationWeeks] = useState<2 | 4>(4);

  const load = useCallback(async () => {
    // Keep showing the current data while refreshing; spinner only when
    // there is nothing to show yet.
    if (!hasStateRef.current) setLoading(true);
    try {
      const res = await fetch(BILLING_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      const payload = (await res.json()) as BillingState;
      primeCachedJson(cacheUserId, BILLING_URL, payload);
      hasStateRef.current = true;
      setState(payload);
      setStateIsLive(true);
    } catch {
      toast.error(t("toastLoadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t, cacheUserId]);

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
    if (!stateIsLive || !state?.subscription) return;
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
  }, [state, stateIsLive, t]);

  // React to purchase/publish events from other pages by refetching
  // the subscription so the post-buckets table stays fresh.
  useEffect(() => {
    const handler = () => {
      void load();
    };
    window.addEventListener("clever-billing-updated", handler);
    return () => window.removeEventListener("clever-billing-updated", handler);
  }, [load]);

  const sub = state?.subscription ?? null;
  const subscriptionActive = Boolean(sub?.active && sub?.expiresAt && new Date(sub.expiresAt) > new Date());
  const subExpiresAt = sub?.expiresAt ? new Date(sub.expiresAt) : null;

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "en-GB", { dateStyle: "medium" }),
    [locale],
  );
  /**
   * Buy → coupon step (PRD §5.1) → in-app Stripe Payment Element. Shared
   * with the dashboard's purchase modal via `usePackageCheckout`.
   */
  const { buy, buyingCode, dialogs: checkoutDialogs, currencyFormatter } = usePackageCheckout({
    ariaLabel: t("confirmPurchaseTitle"),
    onComplete: () => {
      toast.success(t("toastPurchaseSuccess"));
      // Cached balances are outdated now; the event below refetches this
      // page's data (and invalidates every other cached screen).
      invalidateCachedJson(BILLING_URL);
      // The existing state-watcher effect will fire the queued
      // publish (if any) once the refetch reflects new credits.
      window.dispatchEvent(new Event("clever-billing-updated"));
    },
  });

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-4 sm:px-6 sm:py-6 md:py-8" dir="rtl">
      <header className="text-right">
        <h1 className="text-2xl font-semibold text-slate-900 sm:text-xl">{t("pageTitle")}</h1>
        <p className="mt-1 text-base text-slate-600 sm:text-sm">{t("pageSubtitle")}</p>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
        </div>
      ) : (
        <>
          {/* Credits */}
          <section id="credits" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
            <div>
              <h2 className="text-xl font-semibold text-slate-900 sm:text-lg">{t("creditsTitle")}</h2>
              <p className="mt-1 text-base text-slate-600 sm:text-sm">{t("creditsSubtitle")}</p>
            </div>

            <div className="mt-5">
              <PurchaseAdsPanel
                variant="page"
                purchaseType={creditsPurchaseType}
                onPurchaseTypeChange={setCreditsPurchaseType}
                durationWeeks={creditsDurationWeeks}
                onDurationWeeksChange={setCreditsDurationWeeks}
                buyingCode={buyingCode}
                onBuy={(orderType, packageCode) => buy(orderType, packageCode)}
                formatCurrency={(value) => currencyFormatter.format(value)}
              />
            </div>
          </section>

          {/* Subscription */}
          <section id="subscription" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{t("subscriptionTitle")}</h2>
                <p className="mt-1 text-sm text-slate-600">{t("subscriptionSubtitle")}</p>
              </div>
              <div
                className={`rounded-xl px-4 py-3 text-right ${subscriptionActive ? "bg-emerald-50" : "bg-slate-100"}`}
              >
                <p className="flex items-center justify-end gap-1 text-xs font-medium text-slate-500">
                  {subscriptionActive ? (
                    <TickCircle className="h-3.5 w-3.5 text-emerald-500" aria-hidden />
                  ) : (
                    <Status className="h-3.5 w-3.5 text-slate-400" aria-hidden />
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
                  onBuy={() => buy("SUBSCRIPTION", pkg.code)}
                  labelBuy={subscriptionActive ? t("renewSubscription") : t("buySubscription")}
                  labelUnits={(w: number) => t("subscriptionPackageSummary", { weeks: w })}
                />
              ))}
            </div>
          </section>
        </>
      )}

      {checkoutDialogs}
    </div>
  );
}


