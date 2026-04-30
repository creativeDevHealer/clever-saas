"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { InfoCircle } from "@/lib/iconsax";
import { X } from "lucide-react";

/**
 * Reads the `?auth_error=<code>` query param that `/api/auth/callback` and
 * `/update-password` set when something goes wrong, and surfaces a human
 * message on the landing page. Known codes live in the `authErrors.*`
 * translation namespace; unknown codes fall back to a generic message.
 */
export default function AuthErrorBanner() {
  const t = useTranslations("authErrors");
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCode = searchParams?.get("auth_error") ?? null;

  const [dismissed, setDismissed] = useState(false);

  // Reset when a new error code appears.
  useEffect(() => {
    setDismissed(false);
  }, [rawCode]);

  const message = useMemo(() => {
    if (!rawCode) return null;
    // Only accept known keys to avoid leaking attacker-controlled strings
    // into the UI if someone crafts a ?auth_error=... with XSS-like intent.
    const knownKeys: Record<string, string> = {
      missing_code: "missingCode",
      exchange_failed: "exchangeFailed",
      verify_failed: "verifyFailed",
      recovery_expired: "recoveryExpired",
      email_missing: "emailMissing",
      callback_failed: "callbackFailed",
    };
    const key = knownKeys[rawCode] ?? "generic";
    return t(key);
  }, [rawCode, t]);

  if (!rawCode || !message || dismissed) return null;

  const handleClose = () => {
    setDismissed(true);
    // Strip the query param so a refresh doesn't re-surface the banner.
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.delete("auth_error");
    const query = params.toString();
    router.replace(query ? `/?${query}` : "/", { scroll: false });
  };

  return (
    <div
      role="alert"
      aria-live="polite"
      className="fixed top-4 left-1/2 z-[60] w-[min(calc(100vw-2rem),560px)] -translate-x-1/2"
    >
      <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-[0_18px_45px_rgba(127,29,29,0.2)]">
        <InfoCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" aria-hidden />
        <p className="flex-1 font-medium">{message}</p>
        <button
          type="button"
          onClick={handleClose}
          aria-label={t("dismiss")}
          className="shrink-0 rounded-lg p-1 text-red-600 transition hover:bg-red-100"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
