"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Sms } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { LandingI18nProvider } from "@/app/components/LandingI18nProvider";

export default function ForgotPasswordForm() {
  return (
    <LandingI18nProvider>
      <ForgotPasswordFormInner />
    </LandingI18nProvider>
  );
}

function ForgotPasswordFormInner() {
  const t = useTranslations("authModal");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError(t("validationEmailRequired"));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(t("validationEmailInvalid"));
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      // `redirectTo` must match one of the entries in Supabase dashboard →
      // Authentication → URL Configuration → Redirect URLs.
      const redirectTo = `${window.location.origin}/api/auth/callback?next=/update-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setSentTo(trimmed);
    } catch {
      setError(t("errorNetwork"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] flex items-center justify-center px-6" dir="rtl">
      <div className="w-full max-w-[480px] rounded-[36px] border border-slate-100 bg-white p-10 shadow-[0_30px_80px_rgba(15,23,42,0.18)]">
        <h1 className="text-2xl font-semibold text-slate-900">{t("forgotPasswordTitle")}</h1>
        <p className="mt-2 text-sm text-slate-600">{t("forgotPasswordSubtitle")}</p>

        {sentTo ? (
          <div className="mt-8 flex flex-col items-center gap-4 rounded-2xl bg-emerald-50 px-6 py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Sms className="h-6 w-6" aria-hidden />
            </div>
            <div>
              <p className="text-base font-semibold text-slate-900">
                {t("forgotPasswordSentTitle")}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {t("forgotPasswordSentBody", { email: sentTo })}
              </p>
            </div>
            <Link
              href="/"
              className="mt-2 inline-flex h-11 items-center justify-center rounded-full border border-slate-200 px-6 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t("backToSignIn")}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>{t("emailLabel")}</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t("emailPlaceholder")}
                className={`h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-right text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30 ${
                  error ? "ring-2 ring-red-400 focus:ring-red-400" : ""
                }`}
              />
            </label>

            {error ? (
              <p className="text-xs font-medium text-red-500 text-right">{error}</p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-14 w-full flex items-center justify-center rounded-full bg-[#2146f5] text-base font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? <Loader2 className="h-6 w-6 animate-spin" /> : t("forgotPasswordCta")}
            </button>

            <Link
              href="/"
              className="mt-2 text-center text-sm font-medium text-[#2146f5] hover:underline"
            >
              {t("backToSignIn")}
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
