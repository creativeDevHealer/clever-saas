"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { ShoppingCart, TickCircle } from "@/lib/iconsax";

import { CREDIT_PACKAGES } from "@/lib/billing-packages";
import {
  resolvePublishCreditSource,
  type PublishCreditSource,
} from "@/lib/post-credit-buckets";

import { useIlsFormatter } from "./usePackageCheckout";

type Buckets = {
  twoWeek: { monthly: number; oneTime: number; free: number };
  fourWeek: { monthly: number; oneTime: number; free: number };
};

type BillingSnapshot = {
  subscription?: {
    postsTwoWeekOneTime?: number;
    postsTwoWeekMonthly?: number;
    postsFourWeekOneTime?: number;
    postsFourWeekMonthly?: number;
  } | null;
  freePosts?: { twoWeek?: number; fourWeek?: number };
};

function toBuckets(data: BillingSnapshot): Buckets {
  const sub = data.subscription ?? {};
  return {
    twoWeek: {
      monthly: sub.postsTwoWeekMonthly ?? 0,
      oneTime: sub.postsTwoWeekOneTime ?? 0,
      free: data.freePosts?.twoWeek ?? 0,
    },
    fourWeek: {
      monthly: sub.postsFourWeekMonthly ?? 0,
      oneTime: sub.postsFourWeekOneTime ?? 0,
      free: data.freePosts?.fourWeek ?? 0,
    },
  };
}

async function fetchBuckets(): Promise<Buckets | null> {
  try {
    const res = await fetch("/api/employer/billing", { cache: "no-store" });
    if (!res.ok) return null;
    return toBuckets((await res.json()) as BillingSnapshot);
  } catch {
    return null;
  }
}

/**
 * The employer's post-credit balance, kept fresh while the job editor is
 * open: refetched on every `clever-billing-updated` event, and polled
 * after an in-editor purchase until the webhook has credited it.
 */
export function usePublishCreditStatus(enabled: boolean) {
  const [buckets, setBuckets] = useState<Buckets | null>(null);
  const pollIdRef = useRef(0);

  const load = useCallback(async (): Promise<Buckets | null> => {
    const next = await fetchBuckets();
    if (next) setBuckets(next);
    return next;
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const refresh = () => {
      void fetchBuckets().then((next) => {
        if (active && next) setBuckets(next);
      });
    };
    refresh();
    window.addEventListener("clever-billing-updated", refresh);
    const pollRef = pollIdRef;
    return () => {
      active = false;
      window.removeEventListener("clever-billing-updated", refresh);
      pollRef.current += 1; // cancel any running poll
    };
  }, [enabled]);

  /** Poll (~60s max) until credits for `weeks` exceed the current balance. */
  const pollUntilCredited = useCallback(
    async (weeks: 2 | 4) => {
      const pollId = ++pollIdRef.current;
      const totalFor = (b: Buckets | null) => {
        if (!b) return 0;
        const d = weeks === 2 ? b.twoWeek : b.fourWeek;
        return d.monthly + d.oneTime;
      };
      const before = totalFor(buckets);
      for (let attempt = 0; attempt < 30; attempt++) {
        if (pollIdRef.current !== pollId) return;
        const next = await load();
        if (totalFor(next) > before) return;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    },
    [buckets, load],
  );

  const sourceFor = useCallback(
    (weeks: 2 | 4): { source: PublishCreditSource; remaining: number; free: number } | null => {
      if (!buckets) return null;
      const d = weeks === 2 ? buckets.twoWeek : buckets.fourWeek;
      return {
        source: resolvePublishCreditSource({
          monthly: d.monthly,
          oneTime: d.oneTime,
          freeOneTime: d.free,
        }),
        remaining: d.monthly + d.oneTime,
        free: d.free,
      };
    },
    [buckets],
  );

  return { loaded: buckets !== null, sourceFor, pollUntilCredited };
}

/**
 * Price element shown next to the editor's Publish button once an ad
 * duration is chosen. Mirrors what publishing will actually consume
 * (see `decrementPostBucket`: monthly credit first, then one-time):
 *
 *   - free gift ad    → "Free" (button look, not clickable)
 *   - paid credit     → "From your package · N left" (not clickable)
 *   - nothing         → single-ad list price for the duration, clickable,
 *                       opens the purchase modal
 */
export default function PublishPriceButton({
  durationWeeks,
  status,
  onBuy,
}: {
  durationWeeks: 2 | 4;
  status: { source: PublishCreditSource; remaining: number; free: number } | null;
  onBuy: () => void;
}) {
  const t = useTranslations("jobPostingEditor");
  const tBilling = useTranslations("employerBilling");
  const formatter = useIlsFormatter();

  const base =
    "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold";

  if (!status) {
    return (
      <span
        className={`${base} w-[120px] animate-pulse border border-slate-200 bg-slate-100`}
        aria-hidden
      />
    );
  }

  if (status.source === "free") {
    const hint = t("priceFreeHint", { count: status.free });
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        title={hint}
        aria-label={`${t("priceFree")} - ${hint}`}
        className={`${base} cursor-default border border-emerald-200 bg-emerald-50 text-emerald-700`}
      >
        <Gift className="h-4 w-4" aria-hidden />
        {t("priceFree")}
      </button>
    );
  }

  if (status.source === "credit") {
    const hint = t("priceFromPackageHint", { weeks: durationWeeks });
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        title={hint}
        aria-label={`${t("priceFromPackage", { count: status.remaining })} - ${hint}`}
        className={`${base} cursor-default border border-slate-200 bg-slate-50 text-slate-700`}
      >
        <TickCircle className="h-4 w-4 text-emerald-600" aria-hidden />
        {t("priceFromPackage", { count: status.remaining })}
      </button>
    );
  }

  // Single-ad list price — same catalog the billing page renders.
  const single = CREDIT_PACKAGES.find((p) => p.ads === 1 && p.weeks === durationWeeks);
  if (!single) return null;
  const label = tBilling("perAdPrice", { price: formatter.format(single.priceIls) });
  const hint = t("priceBuyHint", { weeks: durationWeeks });
  return (
    <button
      type="button"
      onClick={onBuy}
      title={hint}
      aria-label={`${label} - ${hint}`}
      className={`${base} cursor-pointer border border-[#2146f5] bg-white text-[#2146f5] shadow-sm transition-all duration-200 hover:bg-[#EEF1FF] active:scale-[0.98]`}
    >
      <ShoppingCart className="h-4 w-4" aria-hidden />
      {label}
    </button>
  );
}
