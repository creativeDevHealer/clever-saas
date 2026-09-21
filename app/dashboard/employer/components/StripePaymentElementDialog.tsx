"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import {
  Elements,
  ExpressCheckoutElement,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";

type Props = {
  open: boolean;
  clientSecret: string | null;
  /** "payment" for one-time PaymentIntents, "subscription" for recurring. */
  mode?: "payment" | "subscription";
  /** Localised price label rendered on the Pay button (e.g. "₪ 1,400"). */
  amountLabel?: string | null;
  onClose: () => void;
  /** Fires once the PaymentIntent confirms successfully. */
  onComplete?: () => void;
  ariaLabel?: string;
};

let cachedStripePromise: Promise<Stripe | null> | null = null;

function getStripePromise(): Promise<Stripe | null> | null {
  if (typeof window === "undefined") return null;
  if (cachedStripePromise) return cachedStripePromise;
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.warn(
        "[stripe] NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set - Payment Element cannot mount.",
      );
    }
    return null;
  }
  cachedStripePromise = loadStripe(key);
  return cachedStripePromise;
}

/**
 * Stripe Elements loads our Discovery FS font inside its iframe (which
 * runs on js.stripe.com) so the form typography matches the rest of the
 * app. Stripe pulls the .ttf files cross-origin — next.config.ts adds
 * `Access-Control-Allow-Origin: *` to /fonts/* for that to succeed.
 *
 * Built lazily because `window.location.origin` is needed to produce
 * absolute URLs that Stripe's iframe can dereference.
 */
function buildFontSources():
  | { family: string; src: string; weight: string; style: "normal" }[]
  | undefined {
  if (typeof window === "undefined") return undefined;
  const origin = window.location.origin;
  return [
    { family: "Discovery FS", src: `url(${origin}/fonts/Discovery_Fs-Regular.ttf)`, weight: "400", style: "normal" },
    { family: "Discovery FS", src: `url(${origin}/fonts/Discovery_Fs-Medium.ttf)`, weight: "500", style: "normal" },
    { family: "Discovery FS", src: `url(${origin}/fonts/Discovery_Fs-Demibold.ttf)`, weight: "600", style: "normal" },
    { family: "Discovery FS", src: `url(${origin}/fonts/Discovery_Fs-Bold.ttf)`, weight: "700", style: "normal" },
  ];
}

/**
 * Modal wrapper around Stripe Payment Element. Lives in our own form
 * (Hebrew labels, RTL) instead of Stripe Embedded Checkout so the page
 * can render in Hebrew — Embedded Checkout doesn't ship he/ar locales.
 *
 * Renders an ExpressCheckoutElement above the PaymentElement so any
 * wallet button the buyer's browser supports (Apple Pay on Safari with
 * a verified domain, Google Pay on Chrome, Stripe Link) appears as a
 * one-tap option on top of the form.
 *
 * On submit we call `stripe.confirmPayment({ redirect: "if_required" })`;
 * if Stripe doesn't redirect (the typical card path), we surface success
 * via `onComplete` and the parent reacts (refresh credits, run the
 * queued auto-publish, etc).
 */
export default function StripePaymentElementDialog({
  open,
  clientSecret,
  mode,
  amountLabel,
  onClose,
  onComplete,
  ariaLabel,
}: Props) {
  const t = useTranslations("employerBilling");
  const stripePromise = useMemo(() => getStripePromise(), []);
  const fonts = useMemo(() => buildFontSources(), []);
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  // Lock close while Stripe is mid-confirm so the dialog doesn't unmount
  // and discard the in-flight PaymentIntent.
  const [submitting, setSubmitting] = useState(false);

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
      if (event.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, submitting, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-stretch justify-center bg-slate-900/60 transition-opacity duration-200 ease-out sm:items-center sm:p-4 ${visible ? "opacity-100" : "opacity-0"
        }`}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? t("checkoutDialogTitle")}
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className={`relative flex h-full w-full flex-col overflow-hidden bg-white shadow-xl transition-all duration-200 ease-out sm:h-auto sm:max-h-[92vh] sm:max-w-lg sm:rounded-2xl ${visible ? "opacity-100 sm:scale-100 sm:translate-y-0" : "opacity-0 sm:scale-95 sm:translate-y-2"
          }`}
        dir="rtl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-900">
            {t("checkoutDialogTitle")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            aria-label={t("checkoutDialogClose")}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!stripePromise || !clientSecret ? (
            <div className="flex min-h-[300px] items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : (
            <Elements
              key={clientSecret}
              stripe={stripePromise}
              options={{
                clientSecret,
                locale: "he",
                fonts,
                appearance: {
                  theme: "stripe",
                  variables: {
                    colorPrimary: "#2146f5",
                    fontFamily: '"Discovery FS", system-ui, -apple-system, "Segoe UI", sans-serif',
                    borderRadius: "10px",
                  },
                },
              }}
            >
              <CheckoutForm
                mode={mode ?? "payment"}
                amountLabel={amountLabel ?? null}
                submitting={submitting}
                setSubmitting={setSubmitting}
                onComplete={onComplete}
              />
            </Elements>
          )}
        </div>
      </div>
    </div>
  );
}

function CheckoutForm({
  mode,
  amountLabel,
  submitting,
  setSubmitting,
  onComplete,
}: {
  mode: "payment" | "subscription";
  amountLabel: string | null;
  submitting: boolean;
  setSubmitting: (value: boolean) => void;
  onComplete?: () => void;
}) {
  const t = useTranslations("employerBilling");
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [hasExpressMethod, setHasExpressMethod] = useState(false);

  const confirm = async () => {
    if (!stripe || !elements || submitting) return;
    setSubmitting(true);
    setError(null);
    const submitResult = await elements.submit();
    if (submitResult.error) {
      setError(submitResult.error.message ?? t("checkoutErrorGeneric"));
      setSubmitting(false);
      return;
    }
    const { error: confirmError } = await stripe.confirmPayment({
      elements,
      // No return_url unless a payment method genuinely needs one
      // (some non-card flows). For card / wallet payments Stripe
      // completes in place and we close the modal from `onComplete`
      // below.
      confirmParams: {
        return_url: `${window.location.origin}/dashboard/employer/billing?purchase=success`,
      },
      redirect: "if_required",
    });
    if (confirmError) {
      setError(confirmError.message ?? t("checkoutErrorGeneric"));
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
    onComplete?.();
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void confirm();
  };

  // Suppress mode-only-difference lint: we deliberately use the same
  // confirm() for both card and wallet paths because Stripe routes the
  // two through the same `confirmPayment` API.
  void mode;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <ExpressCheckoutElement
        onReady={(event) => {
          // event.availablePaymentMethods is null until Stripe checks
          // browser/dashboard support; we render the divider only once
          // we know at least one wallet button is shown.
          const methods = event.availablePaymentMethods ?? null;
          setHasExpressMethod(
            Boolean(
              methods &&
                Object.values(methods as Record<string, boolean | undefined>).some(Boolean),
            ),
          );
        }}
        onConfirm={() => void confirm()}
        options={{
          buttonType: { applePay: "buy", googlePay: "buy" },
        }}
      />
      {hasExpressMethod ? (
        <div className="relative my-1 text-center">
          <span className="absolute inset-x-0 top-1/2 -z-0 h-px bg-slate-200" aria-hidden />
          <span className="relative bg-white px-3 text-xs font-medium text-slate-500">
            {t("checkoutOrPayWithCard")}
          </span>
        </div>
      ) : null}
      <PaymentElement
        onReady={() => setReady(true)}
        options={{
          layout: { type: "tabs", defaultCollapsed: false },
        }}
      />
      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!stripe || !elements || !ready || submitting}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2146f5] px-5 text-base font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : null}
        {amountLabel
          ? t("checkoutPayWithAmount", { amount: amountLabel })
          : t("checkoutPay")}
      </button>
      <p className="text-center text-xs text-slate-500">
        {t("checkoutSecuredByStripe")}
      </p>
    </form>
  );
}
