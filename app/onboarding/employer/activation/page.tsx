"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type CheckoutStatus = "checking" | "pending" | "paid" | "failed";

export default function EmployerActivationPage() {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const [status, setStatus] = useState<CheckoutStatus>("checking");
  const [message, setMessage] = useState(() => t("activation.verifying"));

  const sessionId = useMemo(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("session_id") ?? "";
  }, []);

  useEffect(() => {
    if (!sessionId) {
      router.replace("/onboarding/employer/step-2");
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    const checkStatus = async () => {
      try {
        const response = await fetch(
          `/api/payments/checkout-status?session_id=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );

        const payload = (await response.json()) as {
          error?: string;
          status?: "pending" | "paid" | "failed";
          nextRoute?: string;
        };

        if (!active) {
          return;
        }

        if (response.status === 401) {
          router.replace("/");
          return;
        }

        if (!response.ok) {
          setStatus("failed");
          setMessage(payload.error ?? t("activation.verifyFailed"));
          return;
        }

        if (payload.status === "paid") {
          setStatus("paid");
          setMessage(t("activation.paymentConfirmed"));
          router.replace(payload.nextRoute ?? "/dashboard/employer");
          return;
        }

        if (payload.status === "failed") {
          setStatus("failed");
          setMessage(t("activation.paymentFailed"));
          return;
        }

        setStatus("pending");
        setMessage(t("activation.paymentPending"));
        timer = setTimeout(() => {
          void checkStatus();
        }, 2000);
      } catch {
        if (!active) {
          return;
        }
        setStatus("failed");
        setMessage(t("activation.networkIssue"));
      }
    };

    void checkStatus();

    return () => {
      active = false;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [router, sessionId, t]);

  return (
    <div className="grid min-h-screen place-items-center bg-[#F7F8FB] px-6">
      <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-[0_30px_70px_rgba(15,23,42,0.12)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t("activation.kicker")}
        </p>
        <h1 className="mt-4 text-3xl font-semibold text-slate-900">
          {status === "paid" ? t("activation.titleAllSet") : t("activation.titleWait")}
        </h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">{message}</p>

        {status === "failed" ? (
          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/onboarding/employer/step-2")}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-8 text-sm font-semibold text-white"
            >
              {t("activation.backCheckout")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="inline-flex h-11 items-center justify-center rounded-full border border-slate-300 px-8 text-sm font-semibold text-slate-700"
            >
              {t("activation.home")}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
