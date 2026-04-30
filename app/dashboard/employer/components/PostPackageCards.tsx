"use client";

import { Card, ShoppingCart } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";
// Card is used by AdSubscriptionPackageCard and SubscriptionPackageCard.

import type {
  AdSubscriptionPackage,
  CreditPackage,
  SubscriptionPackage,
} from "@/lib/billing-packages";

export function CreditPackageCard({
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
  className,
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
  className?: string;
}) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl border bg-white p-5 transition shadow-sm hover:shadow-md ${popular
        ? "border-[#2146f5] ring-2 ring-[#2146f5]/20"
        : "border-slate-200 hover:border-[#2146f5]/40"
        } ${className ?? ""}`}
    >
      {popular ? (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center whitespace-nowrap rounded-full bg-[#2146f5] px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-white shadow-sm">
          {popularLabel}
        </span>
      ) : null}
      <p className="text-lg font-semibold text-slate-900">{labelUnits(pkg.ads, pkg.weeks)}</p>
      <p className="mt-1 text-base text-slate-500">{perAdLabel}</p>
      <div className="mt-auto pt-5">
        {strikethroughLabel ? (
          <p className="text-base font-medium text-slate-400 line-through">{strikethroughLabel}</p>
        ) : null}
        <p className="mt-1 text-3xl font-bold text-[#2146f5]">{priceLabel}</p>
        {savingsPercent !== null ? (
          <span className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-sm font-bold text-emerald-700">
            {savingsLabel(savingsPercent)}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        className={`mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer ${popular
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

export function AdSubscriptionPackageCard({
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
  className,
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
  className?: string;
}) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl border bg-white p-5 transition shadow-sm hover:shadow-md ${popular
        ? "border-[#2146f5] ring-2 ring-[#2146f5]/20"
        : "border-slate-200 hover:border-[#2146f5]/40"
        } ${className ?? ""}`}
    >
      {popular ? (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center whitespace-nowrap rounded-full bg-[#2146f5] px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-white shadow-sm">
          {popularLabel}
        </span>
      ) : null}
      <p className="text-lg font-semibold text-slate-900">{labelUnits(pkg.ads, pkg.weeks)}</p>
      <p className="mt-1 text-base text-slate-500">{perAdLabel}</p>
      <div className="mt-auto pt-5">
        {strikethroughLabel ? (
          <p className="text-base font-medium text-slate-400 line-through">{strikethroughLabel}</p>
        ) : null}
        <p className="mt-1 text-3xl font-bold text-[#2146f5]">{priceLabel}</p>
        <p className="mt-1 text-base font-medium text-slate-500">{pricePerMonthLabel}</p>
        {savingsPercent !== null ? (
          <span className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-sm font-bold text-emerald-700">
            {savingsLabel(savingsPercent)}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        className={`mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer ${popular
          ? "bg-[#2146f5] text-white hover:brightness-110"
          : "border border-[#2146f5] bg-white text-[#2146f5] hover:bg-[#EEF1FF]"
          }`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Card className="h-4 w-4" />}
        {labelBuy}
      </button>
    </div>
  );
}

export function SubscriptionPackageCard({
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
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Card className="h-4 w-4" />}
        {labelBuy}
      </button>
    </div>
  );
}

export function buildPerAdBaseline<T extends { ads: number; weeks: number; priceIls: number }>(
  packages: readonly T[],
): Map<number, number> {
  const map = new Map<number, number>();
  for (const weeks of [2, 4]) {
    const smallest = packages
      .filter((p) => p.weeks === weeks)
      .reduce<T | null>((acc, p) => (acc === null || p.ads < acc.ads ? p : acc), null);
    if (smallest) map.set(weeks, smallest.priceIls / smallest.ads);
  }
  return map;
}

export function buildStrikethrough(
  baseline: Map<number, number>,
  ads: number,
  weeks: number,
  actualPrice: number,
  format: (n: number) => string,
): string | null {
  const perAd = baseline.get(weeks);
  if (!perAd) return null;
  const projected = Math.round(perAd * ads);
  if (projected <= actualPrice) return null;
  return format(projected);
}

export function computeSavingsPercent(
  baseline: Map<number, number>,
  ads: number,
  weeks: number,
  actualPrice: number,
): number | null {
  const perAd = baseline.get(weeks);
  if (!perAd) return null;
  const projected = Math.round(perAd * ads);
  if (projected <= actualPrice) return null;
  return Math.round(((projected - actualPrice) / projected) * 100);
}

export const POPULAR_ONE_TIME_ADS = 5;
export const POPULAR_MONTHLY_ADS = 8;
