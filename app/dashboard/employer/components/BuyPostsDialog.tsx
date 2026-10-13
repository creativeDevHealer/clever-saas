"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { toast } from "sonner";

import { runAutoPublishAfterPayment } from "@/lib/auto-publish-runner";

import PurchaseAdsPanel, { type AdDurationWeeks, type AdPurchaseType } from "./PurchaseAdsPanel";
import { usePackageCheckout, type CompletedPackagePurchase } from "./usePackageCheckout";

type Props = {
  open: boolean;
  /**
   * Ad duration to preselect. In the "needCredits" variant it is also the
   * duration the queued job needs, so only a matching purchase can
   * auto-publish it.
   */
  durationWeeks: AdDurationWeeks;
  onClose: () => void;
  /**
   * "needCredits" (default) — opened after a publish attempt failed for
   * lack of credits; the job is already saved as a draft and an
   * auto-publish intent is queued.
   * "quickBuy" — opened from the job editor's price button; nothing is
   * queued, the employer returns to the editor after paying.
   */
  variant?: "needCredits" | "quickBuy";
  /** Fires after a successful payment (before the dialog closes). */
  onPurchased?: (purchase: CompletedPackagePurchase) => void;
};

/**
 * Purchase-ads modal. Shows exactly the same content as the main
 * "Purchase ads" (billing) screen — one-time / monthly toggle, 2 weeks /
 * 1 month toggle, validity info and every package — via the shared
 * `PurchaseAdsPanel`, and pays through the same coupon → Stripe Payment
 * Element flow, so the employer never leaves the page they were on.
 */
export default function BuyPostsDialog({
  open,
  durationWeeks,
  onClose,
  variant = "needCredits",
  onPurchased,
}: Props) {
  const t = useTranslations("employerBilling");
  const tAds = useTranslations("employerAds");
  const [purchaseType, setPurchaseType] = useState<AdPurchaseType>("oneTime");
  const [selectedWeeks, setSelectedWeeks] = useState<AdDurationWeeks>(durationWeeks);
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

  const checkout = usePackageCheckout({
    ariaLabel: tAds("buyPostsDialogTitle"),
    onComplete: (purchase) => {
      onPurchased?.(purchase);
      onClose();
      toast.success(t("toastPurchaseSuccess"));
      window.dispatchEvent(new Event("clever-billing-updated"));

      if (variant !== "needCredits") return;
      // Credits for a different duration can't publish the queued job
      // (the publish API spends the job's own duration bucket), so don't
      // poll for them — tell the employer the job is still a draft.
      if (purchase.adWeeks !== durationWeeks) {
        toast.info(tAds("buyPostsDurationMismatchToast", { weeks: durationWeeks }));
        return;
      }
      // Poll until the webhook credits the bucket, then publish the
      // queued job. We stay on the current page the whole time.
      void (async () => {
        const result = await runAutoPublishAfterPayment();
        if (result === "published") {
          toast.success(t("toastAutoPublishSuccess"));
          window.dispatchEvent(new Event("clever-billing-updated"));
        } else if (result === "insufficient" || result === "publish-failed") {
          toast.error(t("toastAutoPublishFailed"));
        }
      })();
    },
  });

  // Each time the dialog opens, start from the duration the caller asked
  // for and the one-time tab, like a fresh visit to the billing page.
  // (Adjusted during render rather than in an effect, per React docs.)
  const [openedFor, setOpenedFor] = useState<{ open: boolean; weeks: AdDurationWeeks }>({
    open,
    weeks: durationWeeks,
  });
  if (openedFor.open !== open || (open && openedFor.weeks !== durationWeeks)) {
    setOpenedFor({ open, weeks: durationWeeks });
    if (open) {
      setSelectedWeeks(durationWeeks);
      setPurchaseType("oneTime");
    }
  }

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

  const { busy } = checkout;
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      // While the coupon / payment step is up, Escape belongs to it.
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, busy, onClose]);

  if (!mounted) return null;

  const showMismatch = variant === "needCredits" && selectedWeeks !== durationWeeks;

  return (
    <>
      <div
        className={`fixed inset-0 z-[70] flex items-stretch justify-center bg-slate-900/55 transition-opacity duration-200 ease-out sm:items-center sm:p-4 ${visible ? "opacity-100" : "opacity-0"
          }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-posts-dialog-title"
        onClick={() => {
          if (!busy) onClose();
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
              <h3 id="buy-posts-dialog-title" className="text-lg font-semibold text-slate-900">
                {tAds("buyPostsDialogTitle")}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {variant === "quickBuy"
                  ? tAds("buyPostsQuickBuySubtitle")
                  : tAds("needCreditsBody", { weeks: durationWeeks })}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              aria-label={tAds("needCreditsLater")}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {showMismatch ? (
              <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                {tAds("buyPostsDurationMismatch", { weeks: durationWeeks })}
              </p>
            ) : null}
            <PurchaseAdsPanel
              variant="modal"
              purchaseType={purchaseType}
              onPurchaseTypeChange={setPurchaseType}
              durationWeeks={selectedWeeks}
              onDurationWeeksChange={setSelectedWeeks}
              buyingCode={checkout.buyingCode}
              disabled={busy}
              onBuy={checkout.buy}
              formatCurrency={(value) => checkout.currencyFormatter.format(value)}
            />
          </div>
        </div>
      </div>

      {checkout.dialogs}
    </>
  );
}
