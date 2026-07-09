"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight2 } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";
import { useFormik } from "formik";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import * as Yup from "yup";

import AuthSocialSection from "./AuthSocialSection";
import RequiredAsterisk from "./RequiredAsterisk";
import RequiredFieldsHint from "./RequiredFieldsHint";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { clearAllOnboardingStorage } from "@/lib/onboarding-draft";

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

        // Different account just logged in — wipe any onboarding draft state
        // left in browser storage by a previous user. Without this, the form
        // pre-fills with the previous user's data on the next page mount and
        // could overwrite the new user's profile on submit.
        clearAllOnboardingStorage();

        // /api/auth/me resolves the post-auth landing based on role + onboarding.
        const meResponse = await fetch("/api/auth/me", { cache: "no-store" });
        const me = (await meResponse.json().catch(() => null)) as
          | { user?: { role?: "CANDIDATE" | "EMPLOYER" | "ADMIN" | null } }
          | null;
        const role = me?.user?.role ?? null;
        const dest =
          role === "ADMIN"
            ? "/dashboard/admin"
            : role === "EMPLOYER"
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

  return (
    <section
      className="flex w-full max-w-[560px] flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.18)] sm:max-h-[calc(100vh-2rem)] sm:rounded-[36px]"
      dir="rtl"
    >
      <div className="flex-1 overflow-y-auto p-6 sm:p-10 md:p-12 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="flex items-center justify-start gap-3">
          <h2 className="text-3xl font-semibold text-slate-800">{t("signInTitle")}</h2>
          <button
            className="rounded-full p-1 text-slate-500 transition hover:text-slate-700"
            type="button"
            onClick={onBack}
            aria-label={t("backAria")}
          >
            <ArrowRight2 className="h-5 w-5" />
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
          <RequiredFieldsHint className="self-start" />
          <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
            <span>
              {t("emailLabel")} <RequiredAsterisk />
            </span>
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
            <span>
              {t("passwordLabel")} <RequiredAsterisk />
            </span>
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

          <div className="flex items-center justify-start">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#2146f5] hover:underline"
            >
              {t("forgotPassword")}
            </Link>
          </div>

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
