"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, CircleDashed, CreditCard, Loader2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";

import {
  CREDIT_PACKAGES,
  SUBSCRIPTION_PACKAGES,
  type CreditPackage,
  type SubscriptionPackage,
} from "@/lib/billing-packages";
import ConfirmDialog from "@/app/dashboard/components/ConfirmDialog";

type OrderRow = {
  id: string;
  orderType: "CREDITS" | "SUBSCRIPTION";
  packageCode: string;
  amountIls: number;
  currency: string;
  status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";
  createdAt: string;
  completedAt: string | null;
  invoiceNumber: string | null;
  invoiceUrl: string | null;
};

type BillingState = {
  subscription: {
    active: boolean;
    planType: string;
    tokensRemaining: number;
    durationWeeks: number;
    expiresAt: string | null;
  } | null;
  orders: OrderRow[];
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
    orderType: "CREDITS" | "SUBSCRIPTION";
    packageCode: string;
    title: string;
    priceLabel: string;
  } | null>(null);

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

  // Surface Tranzila return-to-app outcomes from the redirect URL.
  useEffect(() => {
    const purchase = searchParams?.get("purchase");
    if (!purchase) return;
    if (purchase === "success") toast.success(t("toastPurchaseSuccess"));
    else if (purchase === "failure") toast.error(t("toastPurchaseFailure"));
  }, [searchParams, t]);

  const buy = useCallback(
    async (orderType: "CREDITS" | "SUBSCRIPTION", packageCode: string) => {
      setBuyingCode(packageCode);
      try {
        const res = await fetch("/api/payments/tranzila/checkout", {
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
              <div className="rounded-xl bg-[#EEF1FF] px-4 py-3 text-right">
                <p className="text-xs font-medium text-slate-500">{t("creditsRemainingLabel")}</p>
                <p className="mt-0.5 text-2xl font-bold text-[#2146f5]">{tokensRemaining}</p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {CREDIT_PACKAGES.map((pkg) => (
                <CreditPackageCard
                  key={pkg.code}
                  pkg={pkg}
                  priceLabel={currencyFormatter.format(pkg.priceIls)}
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

          {/* Purchase history */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">{t("historyTitle")}</h2>
            <p className="mt-1 text-sm text-slate-600">{t("historySubtitle")}</p>

            {state?.orders.length ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-right text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2">{t("historyDate")}</th>
                      <th className="px-4 py-2">{t("historyType")}</th>
                      <th className="px-4 py-2">{t("historyPackage")}</th>
                      <th className="px-4 py-2">{t("historyAmount")}</th>
                      <th className="px-4 py-2">{t("historyStatus")}</th>
                      <th className="px-4 py-2">{t("historyInvoice")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.orders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-2 text-slate-700">
                          {dateFormatter.format(new Date(o.createdAt))}
                        </td>
                        <td className="px-4 py-2 text-slate-700">
                          {o.orderType === "CREDITS" ? t("historyTypeCredits") : t("historyTypeSubscription")}
                        </td>
                        <td className="px-4 py-2 text-slate-700">{o.packageCode}</td>
                        <td className="px-4 py-2 font-semibold text-slate-900">
                          {currencyFormatter.format(o.amountIls)}
                        </td>
                        <td className="px-4 py-2">
                          <OrderStatusBadge status={o.status} t={t} />
                        </td>
                        <td className="px-4 py-2 text-slate-700">
                          {o.invoiceUrl ? (
                            <a
                              href={o.invoiceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#2146f5] hover:underline"
                            >
                              {o.invoiceNumber ? `#${o.invoiceNumber}` : t("historyInvoiceDownload")}
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                {t("historyEmpty")}
              </p>
            )}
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
  loading,
  disabled,
  onBuy,
  labelBuy,
  labelUnits,
}: {
  pkg: CreditPackage;
  priceLabel: string;
  loading: boolean;
  disabled: boolean;
  onBuy: () => void;
  labelBuy: string;
  labelUnits: (ads: number, weeks: number) => string;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-[#2146f5]/40">
      <p className="text-sm font-semibold text-slate-900">{labelUnits(pkg.ads, pkg.weeks)}</p>
      <p className="mt-auto pt-4 text-2xl font-bold text-[#2146f5]">{priceLabel}</p>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#2146f5] px-4 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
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

function OrderStatusBadge({
  status,
  t,
}: {
  status: OrderRow["status"];
  t: (key: string) => string;
}) {
  const map: Record<OrderRow["status"], { label: string; className: string }> = {
    PENDING: { label: t("historyStatusPending"), className: "bg-amber-50 text-amber-700" },
    COMPLETED: { label: t("historyStatusCompleted"), className: "bg-emerald-50 text-emerald-700" },
    FAILED: { label: t("historyStatusFailed"), className: "bg-rose-50 text-rose-700" },
    CANCELLED: { label: t("historyStatusCancelled"), className: "bg-slate-100 text-slate-600" },
  };
  const item = map[status];
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.className}`}>
      {item.label}
    </span>
  );
}
