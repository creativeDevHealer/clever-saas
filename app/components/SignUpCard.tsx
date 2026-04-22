"use client";

import { useRouter } from "next/navigation";
import { ChevronRight, Loader2 } from "lucide-react";
import { useFormik } from "formik";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import * as Yup from "yup";

import AuthSocialSection from "./AuthSocialSection";
import { splitFullNameForSignup, writeSignupDraft } from "@/lib/onboarding-draft";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type SignUpCardProps = {
  role: "CANDIDATE" | "EMPLOYER";
  onBack?: () => void;
  onSwitchToSignIn?: () => void;
};

type FormValues = {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
};

export default function SignUpCard({
  role,
  onBack,
  onSwitchToSignIn,
}: SignUpCardProps) {
  const t = useTranslations("authModal");
  const router = useRouter();

  const fallbackRoute =
    role === "EMPLOYER" ? "/onboarding?role=employer" : "/onboarding?role=candidate";

  const validationSchema = useMemo(
    () =>
      Yup.object({
        fullName: Yup.string()
          .min(2, t("validationFullNameMin"))
          .required(t("validationFullNameRequired")),
        phone: Yup.string()
          .min(10, t("validationPhoneMin"))
          .required(t("validationPhoneRequired")),
        email: Yup.string()
          .email(t("validationEmailInvalid"))
          .required(t("validationEmailRequired")),
        password: Yup.string()
          .min(6, t("validationPasswordMin"))
          .required(t("validationPasswordRequired")),
        acceptedTerms: Yup.boolean()
          .oneOf([true], t("validationTermsRequired"))
          .required(t("validationTermsRequired")),
      }),
    [t],
  );

  const formik = useFormik<FormValues>({
    initialValues: {
      fullName: "",
      phone: "",
      email: "",
      password: "",
      acceptedTerms: false,
    },
    validationSchema,
    onSubmit: async (values, { setSubmitting, setFieldError }) => {
      try {
        // 1. Create the DB User + Supabase auth user atomically via our
        //    server route (uses admin.createUser).
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: values.fullName.trim(),
            phone: values.phone.trim(),
            email: values.email.trim(),
            password: values.password,
            role,
          }),
        });

        const payload = (await response.json()) as { error?: string; nextRoute?: string };

        if (!response.ok) {
          setFieldError("email", payload.error ?? t("errorSignUpFailed"));
          return;
        }

        // 2. Sign the newly-created user in so cookies are set before we
        //    navigate. This is what produces the sb-*-auth-token cookie.
        const supabase = createSupabaseBrowserClient();
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: values.email.trim().toLowerCase(),
          password: values.password,
        });
        if (signInError) {
          setFieldError("email", t("errorSignUpFailed"));
          return;
        }

        const { firstName, lastName } = splitFullNameForSignup(values.fullName.trim());
        writeSignupDraft({
          firstName,
          lastName,
          email: values.email.trim(),
          phone: values.phone.trim(),
        });

        router.push(payload.nextRoute ?? fallbackRoute);
        router.refresh();
      } catch {
        setFieldError("email", t("errorNetwork"));
      } finally {
        setSubmitting(false);
      }
    },
  });

  return (
    <section
      className="w-full max-w-[560px] max-h-[calc(100vh-2rem)] rounded-[36px] border border-slate-100 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col"
      dir="rtl"
    >
      <div className="flex-1 overflow-y-auto p-10 sm:p-12 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="flex items-center justify-start gap-3">
          <h2 className="text-3xl font-semibold text-slate-800">{t("signUpTitle")}</h2>
          <button
            className="rounded-full p-1 text-slate-500 transition hover:text-slate-700"
            type="button"
            onClick={onBack}
            aria-label={t("backAria")}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-2 flex justify-start items-center gap-2 text-sm text-slate-500">
          <span>{t("alreadyRegistered")}</span>
          <button
            className="font-semibold text-[#2146f5] hover:underline cursor-pointer"
            type="button"
            onClick={onSwitchToSignIn}
          >
            {t("signInLink")}
          </button>
        </div>

        <AuthSocialSection title={t("orSignUpWith")} />

        <form
          className="mt-10 flex flex-col gap-6"
          onSubmit={formik.handleSubmit}
        >
          <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
            <span>{t("fullNameLabel")}</span>
            <input
              type="text"
              name="fullName"
              placeholder={t("fullNamePlaceholder")}
              value={formik.values.fullName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              className={`h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-right text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30 ${formik.touched.fullName && formik.errors.fullName
                ? "ring-2 ring-red-400 focus:ring-red-400"
                : ""
                }`}
            />
            {formik.touched.fullName && formik.errors.fullName ? (
              <p className="text-xs font-medium text-red-500 text-right">
                {formik.errors.fullName}
              </p>
            ) : null}
          </label>

          <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
            <span>{t("phoneLabel")}</span>
            <input
              type="tel"
              name="phone"
              placeholder={t("phonePlaceholder")}
              value={formik.values.phone}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              className={`h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-right text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30 ${formik.touched.phone && formik.errors.phone
                ? "ring-2 ring-red-400 focus:ring-red-400"
                : ""
                }`}
            />
            {formik.touched.phone && formik.errors.phone ? (
              <p className="text-xs font-medium text-red-500 text-right">
                {formik.errors.phone}
              </p>
            ) : null}
          </label>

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
              placeholder={t("passwordPlaceholderCreate")}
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

          <div className="flex flex-col gap-2">
            <label className="flex justify-start items-center gap-3 text-sm text-slate-500 cursor-pointer">
              <span>{t("termsLabel")}</span>
              <input
                type="checkbox"
                name="acceptedTerms"
                checked={formik.values.acceptedTerms}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                className="h-5 w-5 rounded border-slate-300 accent-[#2146f5] cursor-pointer"
              />
            </label>
            {formik.touched.acceptedTerms && formik.errors.acceptedTerms ? (
              <p className="text-xs font-medium text-red-500 text-right">
                {formik.errors.acceptedTerms}
              </p>
            ) : null}
          </div>

          <button
            className="mt-2 h-14 min-w-full flex justify-center items-center rounded-full bg-[#2146f5] text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
            type="submit"
            disabled={formik.isSubmitting || !formik.values.acceptedTerms}
          >
            {formik.isSubmitting ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              t("createAccount")
            )}
          </button>
        </form>
      </div>
    </section>
  );
}
