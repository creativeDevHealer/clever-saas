"use client";

import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useFormik } from "formik";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import * as Yup from "yup";

import AuthSocialSection from "./AuthSocialSection";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type SignInCardProps = {
  onBack?: () => void;
  onSwitchToSignUp?: () => void;
};

type FormValues = {
  email: string;
  password: string;
};

export default function SignInCard({ onBack, onSwitchToSignUp }: SignInCardProps) {
  const t = useTranslations("authModal");
  const router = useRouter();
  const [resetSent, setResetSent] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  const validationSchema = useMemo(
    () =>
      Yup.object({
        email: Yup.string()
          .email(t("validationEmailInvalid"))
          .required(t("validationEmailRequired")),
        password: Yup.string()
          .min(6, t("validationPasswordMin"))
          .required(t("validationPasswordRequired")),
      }),
    [t],
  );

  const formik = useFormik<FormValues>({
    initialValues: {
      email: "",
      password: "",
    },
    validationSchema,
    onSubmit: async (values, { setSubmitting, setFieldError }) => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase.auth.signInWithPassword({
          email: values.email.trim().toLowerCase(),
          password: values.password,
        });

        if (error) {
          setFieldError("password", t("errorSignInFailed"));
          return;
        }

        // /api/auth/me resolves the post-auth landing based on role + onboarding.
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
        router.push(dest);
        router.refresh();
      } catch {
        setFieldError("password", t("errorNetwork"));
      } finally {
        setSubmitting(false);
      }
    },
  });

  const handleForgotPassword = async () => {
    setResetError(null);
    setResetSent(null);
    const email = formik.values.email.trim().toLowerCase();
    if (!email) {
      setResetError(t("validationEmailRequired"));
      return;
    }
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/api/auth/callback?next=/update-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) {
        setResetError(error.message);
        return;
      }
      setResetSent(email);
    } catch {
      setResetError(t("errorNetwork"));
    }
  };

  return (
    <section
      className="w-full max-w-[560px] max-h-[calc(100vh-2rem)] rounded-[36px] border border-slate-100 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col"
      dir="rtl"
    >
      <div className="flex-1 overflow-y-auto p-10 sm:p-12 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="flex items-center justify-start gap-3">
          <h2 className="text-3xl font-semibold text-slate-800">{t("signInTitle")}</h2>
          <button
            className="rounded-full p-1 text-slate-500 transition hover:text-slate-700"
            type="button"
            onClick={onBack}
            aria-label={t("backAria")}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 flex justify-start items-center gap-2 text-sm text-slate-500">
          <span>{t("noAccount")}</span>
          <button
            className="font-semibold text-[#2146f5] hover:underline cursor-pointer"
            type="button"
            onClick={onSwitchToSignUp}
          >
            {t("createOne")}
          </button>
        </div>
        <AuthSocialSection title={t("orContinueWith")} />
        <form
          className="mt-10 flex flex-col gap-6"
          onSubmit={formik.handleSubmit}
        >
          <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
            <span>{t("emailLabel")}</span>
            <input
              type="email"
              name="email"
              placeholder={t("emailPlaceholder")}
              value={formik.values.email}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              className={`h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-right text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30 ${formik.touched.email && formik.errors.email
                ? "ring-2 ring-red-400 focus:ring-red-400"
                : ""
                }`}
            />
            {formik.touched.email && formik.errors.email ? (
              <p className="text-xs font-medium text-red-500 text-right">
                {formik.errors.email}
              </p>
            ) : null}
          </label>

          <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
            <span>{t("passwordLabel")}</span>
            <input
              type="password"
              name="password"
              placeholder={t("passwordPlaceholder")}
              value={formik.values.password}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              className={`h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-right text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30 ${formik.touched.password && formik.errors.password
                ? "ring-2 ring-red-400 focus:ring-red-400"
                : ""
                }`}
            />
            {formik.touched.password && formik.errors.password ? (
              <p className="text-xs font-medium text-red-500 text-right">
                {formik.errors.password}
              </p>
            ) : null}
          </label>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-xs font-medium text-[#2146f5] hover:underline cursor-pointer"
            >
              {t("forgotPassword")}
            </button>
            {resetSent ? (
              <span className="text-xs text-emerald-600">{t("resetSent", { email: resetSent })}</span>
            ) : null}
          </div>
          {resetError ? (
            <p className="text-xs font-medium text-red-500 text-right">{resetError}</p>
          ) : null}

          <button
            className="mt-2 h-14 min-w-full flex justify-center items-center rounded-full bg-[#2146f5] text-base font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
            type="submit"
            disabled={formik.isSubmitting}
          >
            {formik.isSubmitting ? <Loader2 className="h-6 w-6 animate-spin" /> : t("continue")}
          </button>
        </form>
      </div>
    </section>
  );
}
