"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js";

type Props = {
  open: boolean;
  clientSecret: string | null;
  onClose: () => void;
  /** Fired by Stripe when the embedded checkout finishes (payment success). */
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
        "[stripe] NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set - Embedded Checkout cannot mount.",
      );
    }
    return null;
  }
  cachedStripePromise = loadStripe(key);
  return cachedStripePromise;
}

/**
 * Modal wrapper around Stripe Embedded Checkout. Stripe controls the
 * inner iframe; we just hand it a `clientSecret` from a Checkout
 * Session created with `ui_mode: "embedded"`. On payment completion
 * Stripe redirects the parent window to the session's `return_url`.
 */
export default function StripeEmbeddedCheckoutDialog({
  open,
  clientSecret,
  onClose,
  onComplete,
  ariaLabel,
}: Props) {
  const stripePromise = useMemo(() => getStripePromise(), []);
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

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
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-stretch justify-center bg-slate-900/60 transition-opacity duration-200 ease-out sm:items-center sm:p-4 ${visible ? "opacity-100" : "opacity-0"
        }`}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={onClose}
    >
      <div
        className={`relative flex h-full w-full flex-col overflow-hidden bg-white shadow-xl transition-all duration-200 ease-out sm:h-auto sm:max-h-[92vh] sm:max-w-3xl sm:rounded-2xl ${visible ? "opacity-100 sm:scale-100 sm:translate-y-0" : "opacity-0 sm:scale-95 sm:translate-y-2"
          }`}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-full bg-white p-1.5 text-slate-500 shadow-md ring-1 ring-slate-200 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          aria-label="Close"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>

        <div className="flex-1 overflow-y-auto">
          {!stripePromise || !clientSecret ? (
            <div className="flex min-h-[400px] items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : (
            <EmbeddedCheckoutProvider
              key={clientSecret}
              stripe={stripePromise}
              options={{
                clientSecret,
                onComplete: onComplete ?? undefined,
              }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          )}
        </div>
      </div>
    </div>
  );
}
