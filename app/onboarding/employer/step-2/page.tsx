"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Camera, Loader2, X } from "lucide-react";
import { toast } from "sonner";

function RequiredFieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-sm font-medium text-slate-700 mt-0.5">{children}</span>
      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-white">
        <AlertCircle className="h-4 w-4 text-slate-400" />
      </div>
    </div>
  );
}

export default function EmployerOnboardingStepTwoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [companyDescription, setCompanyDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
            logoUrl?: string | null;
          };
        };

        if (!active) return;

        if (response.status === 401) {
          router.push("/");
          return;
        }

        if (!response.ok || !payload.employer) {
          setError(payload.error ?? "Failed to load onboarding data.");
          return;
        }

        const employer = payload.employer;
        setCompanyName(employer.companyName ?? "");
        setWebsite(employer.website ?? "");
        setIndustry(employer.industry ?? "");
        setCompanySize(employer.companySize ?? "");
        setCompanyDescription(employer.companyDescription ?? "");
        setLogoUrl(employer.logoUrl ?? "");
      } catch {
        if (active) setError("Unexpected network error while loading onboarding data.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProfile();
    return () => { active = false; };
  }, [router]);

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be less than 5MB");
      return;
    }

    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/uploads/employer-logo", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "Upload failed");
      }

      const data = (await response.json()) as { url: string };
      setLogoUrl(data.url);
      toast.success("Company logo uploaded successfully");
    } catch {
      toast.error("Failed to upload company logo");
    } finally {
      setUploadingLogo(false);
    }
  };

  const allRequiredComplete =
    companyName.trim().length > 0 &&
    companyDescription.trim().length > 0 &&
    logoUrl.trim().length > 0;

  const handleContinue = async () => {
    if (!allRequiredComplete || saving) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/onboarding/employer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: companyName || null,
          website: website || null,
          industry: industry || null,
          companySize: companySize || null,
          companyDescription: companyDescription || null,
          logoUrl: logoUrl || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to save company details.");
        return;
      }

      router.push("/onboarding/employer/step-3");
    } catch {
      setError("Unexpected network error while saving.");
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
              alt="clever."
              width={120}
              height={40}
              className="h-6 w-auto"
            />
          </div>

          <div className="mx-auto mt-12 w-full max-w-[760px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 2 - Company details
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Set your company profile
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Add your company information and logo. You can complete business & billing in the next step.
            </p>
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[760px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-8 grid w-full max-w-[760px] gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Company details</h2>

              <div className="mt-4 flex flex-col items-start gap-6">
                <div className="flex w-full justify-center">
                  <div className="mt-4 flex flex-col items-center">
                    <RequiredFieldLabel>Company Logo</RequiredFieldLabel>
                    <div className="relative group h-24 w-24">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoUpload}
                      />
                      <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-slate-200 bg-gradient-to-br from-slate-100 to-slate-200">
                        {uploadingLogo ? (
                          <div className="flex h-full w-full items-center justify-center">
                            <Loader2 className="h-8 w-8 animate-spin text-[#2146f5]" />
                          </div>
                        ) : logoUrl ? (
                          <img
                            src={logoUrl}
                            alt="Company logo"
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect fill='%23e2e8f0' width='96' height='96'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='12'%3ELogo%3C/text%3E%3C/svg%3E";
                            }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <span className="text-lg font-medium text-slate-400">Logo</span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingLogo}
                        className="absolute -bottom-1 -left-1 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md transition-all hover:scale-110 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        <Camera className="h-4 w-4 text-[#2146f5]" />
                      </button>
                      {logoUrl && !uploadingLogo && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLogoUrl("");
                          }}
                          className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-600 shadow-md transition-all hover:scale-110 hover:bg-slate-300 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-slate-500">PNG, JPG, GIF or WEBP (max. 5MB)</p>
                  </div>
                </div>

                <div className="grid w-full gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    <RequiredFieldLabel>Company Name</RequiredFieldLabel>
                    <input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Website
                    <input
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="https://..."
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Industry
                    <input
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Company size
                    <input
                      value={companySize}
                      onChange={(e) => setCompanySize(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. 10-50"
                    />
                  </label>
                </div>
                <label className="block w-full text-sm font-medium text-slate-700">
                  <RequiredFieldLabel>Company Description</RequiredFieldLabel>
                  <textarea
                    value={companyDescription}
                    onChange={(e) => setCompanyDescription(e.target.value)}
                    className="mt-2 min-h-[110px] w-full rounded-xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="mx-auto mt-10 flex w-full max-w-[760px] items-center gap-4">
            <button
              type="button"
              onClick={handleContinue}
              disabled={!allRequiredComplete || saving}
              className={`inline-flex h-11 items-center justify-center rounded-full px-10 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${allRequiredComplete ? "bg-[#2146f5]" : "bg-slate-300 text-slate-600"}`}
            >
              {saving ? "Saving..." : "Continue"}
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
                <div className="ml-auto h-[6px] w-1/2 rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">Step 2 of 3</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Company details</p>
              <p className="text-sm text-white/80">
                Add your company information and logo. Business & billing next.
              </p>
            </div>
          </div>
        </aside>
      </div >
    </div >
  );
}
