"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { LandingI18nProvider } from "@/app/components/LandingI18nProvider";

export default function UpdatePasswordForm() {
  return (
    <LandingI18nProvider>
      <UpdatePasswordFormInner />
    </LandingI18nProvider>
  );
}

function UpdatePasswordFormInner() {
  const t = useTranslations("authModal");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError(t("validationPasswordMin"));
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(t("updatePasswordError"));
        return;
      }
      setSuccess(true);
      // Let the server figure out the right landing by consulting /api/auth/me.
      const meResponse = await fetch("/api/auth/me", { cache: "no-store" });
      const me = (await meResponse.json().catch(() => null)) as
        | { user?: { role?: "CANDIDATE" | "EMPLOYER" | null } }
        | null;
      const role = me?.user?.role ?? null;
      const dest =
        role === "EMPLOYER"
          ? "/dashboard/employer"
          : role === "CANDIDATE"
          ? "/dashboard/candidate"
          : "/onboarding";
      setTimeout(() => {
        router.push(dest);
        router.refresh();
      }, 800);
    } catch {
      setError(t("errorNetwork"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] flex items-center justify-center px-6" dir="rtl">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[480px] rounded-[36px] border border-slate-100 bg-white p-10 shadow-[0_30px_80px_rgba(15,23,42,0.18)]"
      >
        <h1 className="text-2xl font-semibold text-slate-900">{t("updatePasswordTitle")}</h1>
        <p className="mt-2 text-sm text-slate-600">{t("updatePasswordSubtitle")}</p>

        <label className="mt-8 flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
          <span>{t("newPasswordLabel")}</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={t("newPasswordPlaceholder")}
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-right text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        {error ? <p className="mt-3 text-xs font-medium text-red-500 text-right">{error}</p> : null}
        {success ? (
          <p className="mt-3 text-xs font-medium text-emerald-600 text-right">
            {t("updatePasswordSuccess")}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting || success}
          className="mt-8 h-14 w-full flex items-center justify-center rounded-full bg-[#2146f5] text-base font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? <Loader2 className="h-6 w-6 animate-spin" /> : t("updatePasswordCta")}
        </button>
      </form>
    </div>
  );
}
