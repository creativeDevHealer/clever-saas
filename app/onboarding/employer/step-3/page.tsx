"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function EmployerOnboardingStepThreePage() {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [businessIdType, setBusinessIdType] = useState("");
  const [businessIdValue, setBusinessIdValue] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [contactName, setContactName] = useState("");

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/onboarding/employer", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          error?: string;
          employer?: {
            businessIdType?: string | null;
            businessIdValue?: string | null;
            billingEmail?: string | null;
            billingAddress?: string | null;
            contactName?: string | null;
          };
          subscription?: { active?: boolean } | null;
        };

        if (!active) return;

        if (response.status === 401) {
          router.push("/");
          return;
        }

        if (!response.ok || !payload.employer) {
          setError(payload.error ?? t("common.errorLoad"));
          return;
        }

        const employer = payload.employer;
        setSubscriptionActive(Boolean(payload.subscription?.active));
        setBusinessIdType(employer.businessIdType ?? "");
        setBusinessIdValue(employer.businessIdValue ?? "");
        setBillingEmail(employer.billingEmail ?? "");
        setBillingAddress(employer.billingAddress ?? "");
        setContactName(employer.contactName ?? "");
      } catch {
        if (active) setError(t("common.errorNetworkLoad"));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProfile();
    return () => { active = false; };
  }, [router, t]);

  const handleComplete = async () => {
    if (saving) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/onboarding/employer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingCompleted: true,
          businessIdType: businessIdType || null,
          businessIdValue: businessIdValue || null,
          billingEmail: billingEmail || null,
          billingAddress: billingAddress || null,
          contactName: contactName || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? t("common.errorCompleteOnboarding"));
        return;
      }

      router.push("/dashboard/employer");
    } catch {
      setError(t("common.errorNetworkSave"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FB]">
        <Loader2 className="h-8 w-8 animate-spin text-[#2146f5]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt={t("common.logoAlt")}
              width={120}
              height={40}
              className="h-6 w-auto"
            />
          </div>

          <div className="mx-auto mt-12 w-full max-w-[760px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              {t("employerStep3.kicker")}
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              {t("employerStep3.title")}
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              {t("employerStep3.subtitle")}
            </p>
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[760px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-8 grid w-full max-w-[760px] gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                {t("employerStep3.sectionTitle")}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {t("employerStep3.sectionHint")}
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  {t("employerStep3.contactName")}
                  <input
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  {t("employerStep3.billingEmail")}
                  <input
                    type="email"
                    value={billingEmail}
                    onChange={(e) => setBillingEmail(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  {t("employerStep3.businessIdType")}
                  <input
                    value={businessIdType}
                    onChange={(e) => setBusinessIdType(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    placeholder={t("employerStep3.placeholderBusinessId")}
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  {t("employerStep3.businessIdValue")}
                  <input
                    value={businessIdValue}
                    onChange={(e) => setBusinessIdValue(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  {t("employerStep3.billingAddress")}
                  <textarea
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    className="mt-2 min-h-[90px] w-full rounded-xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
              </div>
            </div>

            {/* <div className="rounded-2xl border border-[#2146f5]/20 bg-[#F3F6FF] p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Publishing rules
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-4">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <BriefcaseBusiness className="h-4 w-4 text-[#2146f5]" />
                    Matching logic
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    Every job posting must include 10 mandatory criteria. Any update recalculates candidate matching in real time.
                  </p>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <CreditCard className="h-4 w-4 text-[#2146f5]" />
                    Payment gate
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    A posting goes live only after payment. Drafts are unlimited and do not consume posting quota.
                  </p>
                </div>
                <div className="rounded-xl bg-white p-4 sm:col-span-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileText className="h-4 w-4 text-[#2146f5]" />
                    Live posting constraints
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    Live jobs cannot be paused or frozen. Duration is fixed per selected package (2 or 4 weeks).
                  </p>
                </div>
              </div>
            </div> */}
          </div>

          <div className="mx-auto mt-10 flex w-full max-w-[760px] items-center gap-4">
            <button
              type="button"
              onClick={handleComplete}
              disabled={saving}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
            >
              {saving ? t("common.saving") : t("employerStep3.continueDashboard")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/onboarding/employer/step-2")}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5] cursor-pointer"
            >
              {t("common.back")}
            </button>
          </div>
        </section>

        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:self-start lg:h-screen lg:min-h-0">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="mt-6 w-full">
              <div className="h-[6px] w-full rounded-full bg-white/80">
                <div className="ml-auto h-[6px] w-full rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">{t("employerStep3.asideProgress")}</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">{t("employerStep3.asideTitle")}</p>
              <p className="text-sm text-white/80">
                {t("employerStep3.asideBody")}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
