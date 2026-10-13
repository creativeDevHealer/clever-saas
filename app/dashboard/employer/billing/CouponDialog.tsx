"use client";

/**
 * Coupon step at checkout (PRD §5.1).
 *
 * This sits between "Buy" and the Stripe Payment Element rather than
 * inside it, because the amount on a PaymentIntent is fixed at creation —
 * a discount entered after the intent exists could not change what is
 * charged. So the employer confirms the final price here, and the
 * checkout call that follows creates the intent for that amount.
 *
 * Validation is server-side (`/api/payments/coupon/validate`); this only
 * renders the result. The checkout route re-validates independently, so a
 * tampered client cannot buy at a price it invented.
 */

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export type CouponCheck = {
  valid: boolean;
  error?: string;
  code?: string;
  couponPercent?: number;
  employerDiscountPercent?: number;
  appliedPercent?: number;
  appliedSource?: "COUPON" | "EMPLOYER_DISCOUNT" | "NONE";
  originalAmountAgorot?: number;
  finalAmountAgorot?: number;
};

export default function CouponDialog({
  open,
  orderType,
  packageCode,
  listPriceIls,
  formatCurrency,
  onCancel,
  onContinue,
}: {
  open: boolean;
  orderType: "CREDITS" | "SUBSCRIPTION" | "AD_SUBSCRIPTION";
  packageCode: string;
  listPriceIls: number;
  formatCurrency: (value: number) => string;
  onCancel: () => void;
  /** Called with the accepted coupon code, or null if none was applied. */
  onContinue: (couponCode: string | null) => void;
}) {
  const t = useTranslations("employerBilling");
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<CouponCheck | null>(null);

  if (!open) return null;

  const applied = result?.valid ? result : null;
  const finalIls = applied?.finalAmountAgorot != null
    ? applied.finalAmountAgorot / 100
    : listPriceIls;
  const discounted = finalIls !== listPriceIls;

  const check = async () => {
    if (!code.trim()) return;
    setChecking(true);
    try {
      const res = await fetch("/api/payments/coupon/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderType, packageCode, code: code.trim() }),
      });
      if (!res.ok) {
        setResult({ valid: false, error: t("couponCheckFailed") });
        return;
      }
      setResult((await res.json()) as CouponCheck);
    } catch {
      setResult({ valid: false, error: t("couponCheckFailed") });
    } finally {
      setChecking(false);
    }
  };

  const clear = () => {
    setCode("");
    setResult(null);
  };

  return (
    // z-[75]: above the purchase modal (z-[70]) it can be opened from,
    // below the Stripe payment dialog (z-[80]) that follows it.
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("couponTitle")}
        dir="rtl"
        className="w-full max-w-md rounded-2xl bg-white p-5 text-right shadow-xl"
      >
        <h2 className="text-lg font-semibold text-slate-900">{t("couponTitle")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("couponSubtitle")}</p>

        <div className="mt-4 space-y-2">
          <label className="block text-sm font-medium text-slate-700" htmlFor="coupon-code">
            {t("couponLabel")}
          </label>
          <div className="flex gap-2">
            <input
              id="coupon-code"
              value={code}
              disabled={Boolean(applied)}
              placeholder={t("couponPlaceholder")}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void check();
              }}
              className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm uppercase outline-none focus:border-slate-500 disabled:bg-slate-50"
            />
            {applied ? (
              <button
                type="button"
                onClick={clear}
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                {t("couponRemove")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void check()}
                disabled={checking || !code.trim()}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {checking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                {t("couponApply")}
              </button>
            )}
          </div>

          {result && !result.valid ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{result.error}</p>
          ) : null}

          {applied ? (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {/* When the account's standing discount is the larger of the
                  two, say so rather than showing a coupon percentage that
                  isn't the one being applied. */}
              {applied.appliedSource === "EMPLOYER_DISCOUNT"
                ? t("couponEmployerDiscount", { percent: applied.appliedPercent ?? 0 })
                : t("couponApplied", { percent: applied.appliedPercent ?? 0 })}
            </p>
          ) : null}
        </div>

        <dl className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-sm">
          {discounted ? (
            <div className="flex justify-between text-slate-500">
              <dt>{t("couponOriginalPrice")}</dt>
              <dd className="line-through">{formatCurrency(listPriceIls)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between text-base font-semibold text-slate-900">
            <dt>{t("couponFinalPrice")}</dt>
            <dd>{formatCurrency(finalIls)}</dd>
          </div>
        </dl>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              clear();
              onCancel();
            }}
            className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            {t("couponCancel")}
          </button>
          <button
            type="button"
            onClick={() => onContinue(applied?.code ?? null)}
            className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            {t("couponContinue")}
          </button>
        </div>
      </div>
    </div>
  );
}
