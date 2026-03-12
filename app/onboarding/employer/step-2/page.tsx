"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BriefcaseBusiness, CreditCard, FileText, UploadCloud } from "lucide-react";

export default function EmployerOnboardingStepTwoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [companyDescription, setCompanyDescription] = useState("");
  const [businessIdType, setBusinessIdType] = useState("");
  const [businessIdValue, setBusinessIdValue] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [contactName, setContactName] = useState("");
  const [logoName, setLogoName] = useState("");
  // const [planType, setPlanType] = useState<"BASIC" | "PREMIUM">("BASIC");
  // const [postingPackageSize, setPostingPackageSize] = useState(3);
  // const [durationWeeks, setDurationWeeks] = useState<2 | 4>(2);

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
            companyName?: string | null;
            website?: string | null;
            industry?: string | null;
            companySize?: string | null;
            companyDescription?: string | null;
            businessIdType?: string | null;
            businessIdValue?: string | null;
            billingEmail?: string | null;
            billingAddress?: string | null;
            contactName?: string | null;
            logoUrl?: string | null;
            postingPackageSize?: number | null;
            postingDurationWeeks?: number | null;
          };
          subscription?: {
            active?: boolean;
            planType?: "BASIC" | "PREMIUM";
            tokensRemaining?: number;
            durationWeeks?: number;
          } | null;
        };

        if (!active) {
          return;
        }

        if (response.status === 401) {
          router.push("/");
          return;
        }

        if (!response.ok || !payload.employer) {
          setError(payload.error ?? "Failed to load onboarding data.");
          return;
        }

        const employer = payload.employer;
        const subscription = payload.subscription;
        setSubscriptionActive(Boolean(subscription?.active));

        setCompanyName(employer.companyName ?? "");
        setWebsite(employer.website ?? "");
        setIndustry(employer.industry ?? "");
        setCompanySize(employer.companySize ?? "");
        setCompanyDescription(employer.companyDescription ?? "");
        setBusinessIdType(employer.businessIdType ?? "");
        setBusinessIdValue(employer.businessIdValue ?? "");
        setBillingEmail(employer.billingEmail ?? "");
        setBillingAddress(employer.billingAddress ?? "");
        setContactName(employer.contactName ?? "");
        setLogoName(employer.logoUrl ?? "");
        // const resolvedPackageSize =
        //   subscription?.tokensRemaining ?? employer.postingPackageSize ?? 3;
        // setPostingPackageSize(
        //   resolvedPackageSize > 0 ? resolvedPackageSize : 3,
        // );

        // const resolvedDuration =
        //   subscription?.durationWeeks ?? employer.postingDurationWeeks ?? 2;
        // setDurationWeeks(resolvedDuration === 4 ? 4 : 2);

        // setPlanType(subscription?.planType ?? "BASIC");
      } catch {
        if (!active) {
          return;
        }
        setError("Unexpected network error while loading onboarding data.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  const handleComplete = async () => {
    if (saving) {
      return;
    }

    if (subscriptionActive) {
      router.push("/dashboard/employer");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const onboardingResponse = await fetch("/api/onboarding/employer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingCompleted: true,
          companyName: companyName || null,
          website: website || null,
          industry: industry || null,
          companySize: companySize || null,
          companyDescription: companyDescription || null,
          businessIdType: businessIdType || null,
          businessIdValue: businessIdValue || null,
          billingEmail: billingEmail || null,
          billingAddress: billingAddress || null,
          contactName: contactName || null,
          logoUrl: logoName || null,
          // postingDurationWeeks: durationWeeks,
          // postingPackageSize: postingPackageSize,
        }),
      });

      const onboardingPayload = (await onboardingResponse.json()) as { error?: string };

      if (onboardingResponse.status === 401) {
        router.push("/");
        return;
      }

      if (!onboardingResponse.ok) {
        setError(onboardingPayload.error ?? "Failed to save employer onboarding.");
        return;
      }

      // const checkoutResponse = await fetch("/api/payments/checkout", {
      //   method: "POST",
      //   headers: { "Content-Type": "application/json" },
      //   body: JSON.stringify({
      //     planType,
      //     postingPackageSize,
      //     durationWeeks,
      //     context: "onboarding",
      //   }),
      // });
      // const checkoutPayload = (await checkoutResponse.json()) as {
      //   error?: string;
      //   checkoutUrl?: string;
      // };

      // if (checkoutResponse.status === 401) {
      //   router.push("/");
      //   return;
      // }

      // if (!checkoutResponse.ok || !checkoutPayload.checkoutUrl) {
      //   setError(checkoutPayload.error ?? "Failed to create checkout session.");
      //   return;
      // }

      // window.location.href = checkoutPayload.checkoutUrl;

      router.push("/dashboard/employer");
    } catch {
      setError("Unexpected network error while saving onboarding.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt="clever."
              width={120}
              height={40}
              className="h-6 w-auto"
            />
          </div>

          <div className="mx-auto mt-12 w-full max-w-[760px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 2 - Company and Publishing Setup
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Set your employer profile
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Finalize company details and review posting rules before opening
              your first job.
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
                Company details
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Company name
                  <input
                    value={companyName}
                    onChange={(event) => setCompanyName(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Website
                  <input
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Industry
                  <input
                    value={industry}
                    onChange={(event) => setIndustry(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Company size
                  <input
                    value={companySize}
                    onChange={(event) => setCompanySize(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  />
                </label>
              </div>
              <label className="mt-4 block text-sm font-medium text-slate-700">
                Company description
                <textarea
                  value={companyDescription}
                  onChange={(event) => setCompanyDescription(event.target.value)}
                  className="mt-2 min-h-[110px] w-full rounded-xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none"
                />
              </label>
              <label
                htmlFor="company-logo-upload"
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                <input
                  id="company-logo-upload"
                  type="file"
                  className="sr-only"
                  onChange={(event) => {
                    const fileName = event.target.files?.[0]?.name;
                    if (fileName) {
                      setLogoName(fileName);
                    }
                  }}
                />
                <UploadCloud className="h-4 w-4" />
                {logoName || "Upload company logo"}
              </label>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Business & billing details
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                These details appear on invoices and billing communication.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Primary contact name
                  <input
                    value={contactName}
                    onChange={(event) => setContactName(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Billing email
                  <input
                    type="email"
                    value={billingEmail}
                    onChange={(event) => setBillingEmail(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Business ID type
                  <input
                    value={businessIdType}
                    onChange={(event) => setBusinessIdType(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                    placeholder="e.g. VAT / Company ID"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Business ID value
                  <input
                    value={businessIdValue}
                    onChange={(event) => setBusinessIdValue(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Billing address
                  <textarea
                    value={billingAddress}
                    onChange={(event) => setBillingAddress(event.target.value)}
                    className="mt-2 min-h-[90px] w-full rounded-xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {/* <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Subscription setup (required before publish)
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <label className="text-sm font-medium text-slate-700">
                  Plan type
                  <select
                    value={planType}
                    onChange={(event) =>
                      setPlanType(event.target.value === "PREMIUM" ? "PREMIUM" : "BASIC")
                    }
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  >
                    <option value="BASIC">Basic</option>
                    <option value="PREMIUM">Premium</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Number of postings
                  <select
                    value={postingPackageSize}
                    onChange={(event) => setPostingPackageSize(Number(event.target.value))}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  >
                    <option value={1}>1 posting</option>
                    <option value={3}>3 postings</option>
                    <option value={5}>5 postings</option>
                    <option value={10}>10 postings</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Duration
                  <select
                    value={durationWeeks}
                    onChange={(event) => setDurationWeeks(Number(event.target.value) === 4 ? 4 : 2)}
                    className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                  >
                    <option value={2}>2 weeks</option>
                    <option value={4}>4 weeks</option>
                  </select>
                </label>
              </div>
            </div> */}

            <div className="rounded-2xl border border-[#2146f5]/20 bg-[#F3F6FF] p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Publishing rules from requirements
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-4">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <BriefcaseBusiness className="h-4 w-4 text-[#2146f5]" />
                    Matching logic
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    Every job posting must include 10 mandatory criteria. Any
                    update to those criteria recalculates candidate matching in real
                    time.
                  </p>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <CreditCard className="h-4 w-4 text-[#2146f5]" />
                    Payment gate
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    A posting goes live only after payment. Drafts are unlimited
                    and do not consume purchased posting quota.
                  </p>
                </div>
                <div className="rounded-xl bg-white p-4 sm:col-span-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileText className="h-4 w-4 text-[#2146f5]" />
                    Live posting constraints
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-600">
                    Live jobs cannot be paused or frozen. Duration is fixed per
                    selected package (2 or 4 weeks).
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto mt-10 flex w-full max-w-[760px] items-center gap-4">
            <button
              type="button"
              onClick={handleComplete}
              disabled={saving || loading}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer"
            >
              {saving
                ? "Saving..."
                : subscriptionActive
                  ? "Continue to employer dashboard"
                  : "Continue to employer dashboard"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/onboarding")}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5] cursor-pointer"
            >
              Back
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
            <p className="text-sm font-medium text-white/80">Step 2 of 2</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Company setup</p>
              <p className="text-sm text-white/80">
                After this step you can open jobs and proceed to payment before
                publishing.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
