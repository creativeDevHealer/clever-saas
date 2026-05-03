"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { clearAllOnboardingStorage } from "@/lib/onboarding-draft";

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.32 1.53 8.64 3.57l6.42-6.42C34.89 2.7 29.86 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.48 5.8C11.82 12.2 17.4 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.5 24.6c0-1.64-.15-3.21-.43-4.74H24v9.02h12.7c-.55 2.95-2.2 5.45-4.7 7.12l7.18 5.58C43.7 37.3 46.5 31.55 46.5 24.6z"
    />
    <path
      fill="#FBBC05"
      d="M10.04 28.98a14.4 14.4 0 0 1 0-9.96l-7.48-5.8A23.96 23.96 0 0 0 0 24c0 3.88.93 7.56 2.56 10.78l7.48-5.8z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.92-2.13 15.9-5.82l-7.18-5.58c-2 1.35-4.57 2.13-8.72 2.13-6.6 0-12.18-2.7-15.94-6.62l-7.48 5.8C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

type AuthSocialSectionProps = {
  title: string;
};

export default function AuthSocialSection({ title }: AuthSocialSectionProps) {
  const t = useTranslations("authModal");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      // The browser is about to leave for Google's OAuth flow and will land
      // back as a (possibly different) authenticated user. Wipe any previous
      // user's onboarding/signup drafts before we go so they don't reappear
      // pre-filled in the new account's flow.
      clearAllOnboardingStorage();

      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/api/auth/callback`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthError) {
        setError(oauthError.message);
        setLoading(false);
      }
      // On success the browser is redirected to Google — nothing else to do.
    } catch {
      setError(t("errorNetwork"));
      setLoading(false);
    }
  };

  return (
    <div className="mt-8 flex flex-col gap-4">
      <button
        type="button"
        onClick={handleGoogle}
        disabled={loading}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-full border border-slate-200 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
      >
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon />}
        <span>{t("continueWithGoogle")}</span>
      </button>
      {error ? <p className="text-xs font-medium text-red-500 text-center">{error}</p> : null}
      <p className="text-center text-base font-semibold text-slate-700">{title}</p>
    </div>
  );
}
