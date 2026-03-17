"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { ProfileSelect } from "@/app/components/ProfileSelect";
import { EmployerProfileSkeleton } from "@/app/components/ProfilePageSkeleton";
import EmployerDashboardShell from "../components/EmployerDashboardShell";

const INDUSTRY_OPTIONS = [
  { value: "Software Engineering", label: "Software Engineering" },
  { value: "Healthcare", label: "Healthcare" },
  { value: "Finance & Banking", label: "Finance & Banking" },
  { value: "Retail", label: "Retail" },
  { value: "Manufacturing", label: "Manufacturing" },
  { value: "Professional Services", label: "Professional Services" },
  { value: "Media & Communications", label: "Media & Communications" },
  { value: "Education", label: "Education" },
  { value: "Real Estate", label: "Real Estate" },
  { value: "Energy & Utilities", label: "Energy & Utilities" },
  { value: "Transportation & Logistics", label: "Transportation & Logistics" },
  { value: "Hospitality", label: "Hospitality" },
  { value: "Construction", label: "Construction" },
  { value: "Other", label: "Other" },
];

const COMPANY_SIZE_OPTIONS = [
  { value: "1-10", label: "1-10 employees" },
  { value: "11-50", label: "11-50 employees" },
  { value: "51-200", label: "51-200 employees" },
  { value: "201-500", label: "201-500 employees" },
  { value: "501-1000", label: "501-1000 employees" },
  { value: "1001+", label: "1001+ employees" },
];

export default function EmployerProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [companyDescription, setCompanyDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [businessIdType, setBusinessIdType] = useState("");
  const [businessIdValue, setBusinessIdValue] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [contactName, setContactName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialSnapshotRef = useRef<{
    companyName: string;
    website: string;
    industry: string;
    companySize: string;
    companyDescription: string;
    logoUrl: string;
    businessIdType: string;
    businessIdValue: string;
    billingEmail: string;
    billingAddress: string;
    contactName: string;
  } | null>(null);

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
            businessIdType?: string | null;
            businessIdValue?: string | null;
            billingEmail?: string | null;
            billingAddress?: string | null;
            contactName?: string | null;
          };
        };

        if (!active) return;

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok || !payload.employer) {
          setError(payload.error ?? "Failed to load profile.");
          return;
        }

        const employer = payload.employer;
        setCompanyName(employer.companyName ?? "");
        setWebsite(employer.website ?? "");
        setIndustry(employer.industry ?? "");
        setCompanySize(employer.companySize ?? "");
        setCompanyDescription(employer.companyDescription ?? "");
        setLogoUrl(employer.logoUrl ?? "");
        setBusinessIdType(employer.businessIdType ?? "");
        setBusinessIdValue(employer.businessIdValue ?? "");
        setBillingEmail(employer.billingEmail ?? "");
        setBillingAddress(employer.billingAddress ?? "");
        setContactName(employer.contactName ?? "");
        initialSnapshotRef.current = {
          companyName: employer.companyName ?? "",
          website: employer.website ?? "",
          industry: employer.industry ?? "",
          companySize: employer.companySize ?? "",
          companyDescription: employer.companyDescription ?? "",
          logoUrl: employer.logoUrl ?? "",
          businessIdType: employer.businessIdType ?? "",
          businessIdValue: employer.businessIdValue ?? "",
          billingEmail: employer.billingEmail ?? "",
          billingAddress: employer.billingAddress ?? "",
          contactName: employer.contactName ?? "",
        };
      } catch {
        if (active) setError("Unexpected network error while loading profile.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProfile();
    return () => { active = false; };
  }, []);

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

  const saveChanges = async () => {
    if (saving) return;

    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const response = await fetch("/api/onboarding/employer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: companyName.trim() || null,
          website: website.trim() || null,
          industry: industry || null,
          companySize: companySize || null,
          companyDescription: companyDescription.trim() || null,
          logoUrl: logoUrl || null,
          businessIdType: businessIdType.trim() || null,
          businessIdValue: businessIdValue.trim() || null,
          billingEmail: billingEmail.trim() || null,
          billingAddress: billingAddress.trim() || null,
          contactName: contactName.trim() || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to save profile.");
        return;
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
      toast.success("Profile updated successfully");
      initialSnapshotRef.current = {
        companyName: companyName.trim(),
        website: website.trim(),
        industry,
        companySize,
        companyDescription: companyDescription.trim(),
        logoUrl,
        businessIdType: businessIdType.trim(),
        businessIdValue: businessIdValue.trim(),
        billingEmail: billingEmail.trim(),
        billingAddress: billingAddress.trim(),
        contactName: contactName.trim(),
      };
    } catch {
      setError("Unexpected network error while saving profile.");
    } finally {
      setSaving(false);
    }
  };

  const isDirty = useMemo(() => {
    const initial = initialSnapshotRef.current;
    if (!initial) return false;
    return (
      companyName !== initial.companyName ||
      website !== initial.website ||
      industry !== initial.industry ||
      companySize !== initial.companySize ||
      companyDescription !== initial.companyDescription ||
      logoUrl !== initial.logoUrl ||
      businessIdType !== initial.businessIdType ||
      businessIdValue !== initial.businessIdValue ||
      billingEmail !== initial.billingEmail ||
      billingAddress !== initial.billingAddress ||
      contactName !== initial.contactName
    );
  }, [
    companyName,
    website,
    industry,
    companySize,
    companyDescription,
    logoUrl,
    businessIdType,
    businessIdValue,
    billingEmail,
    billingAddress,
    contactName,
  ]);

  const allRequiredComplete = companyName.trim().length > 0 && logoUrl.trim().length > 0;

  if (loading) {
    return (
      <EmployerDashboardShell>
        <EmployerProfileSkeleton />
      </EmployerDashboardShell>
    );
  }

  return (
    <EmployerDashboardShell>
      <div className="space-y-6 px-6 py-6 md:px-8 md:py-8" dir="rtl">
        <div className="text-right">
          <h1 className="text-xl font-semibold text-slate-900">Profile</h1>
          <p className="text-sm text-slate-600">
            Update your company details, logo, and business & billing information.
          </p>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Company profile</h2>
          <p className="mt-1 text-sm text-slate-600">
            This information is shown to candidates on your job postings.
          </p>

          <div className="mt-4 flex flex-col items-center">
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

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Company name
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="Company name"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Website
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="https://..."
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Industry
              <ProfileSelect
                value={industry}
                options={INDUSTRY_OPTIONS}
                onChange={setIndustry}
                placeholder="Select"
                aria-label="Industry"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Company size
              <ProfileSelect
                value={companySize}
                options={COMPANY_SIZE_OPTIONS}
                onChange={setCompanySize}
                placeholder="Select"
                aria-label="Company size"
              />
            </label>
          </div>

          <label className="mt-4 block text-sm font-medium text-slate-700 md:col-span-2">
            Company description
            <textarea
              value={companyDescription}
              onChange={(e) => setCompanyDescription(e.target.value)}
              className="mt-2 min-h-[110px] w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              placeholder="Brief description of your company"
            />
          </label>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">
            Business & billing details
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Used for invoices and billing communication. You can add or update these at any time.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Primary contact name
              <input
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="Contact name"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Billing email
              <input
                type="email"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="billing@company.com"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Business ID type
              <input
                value={businessIdType}
                onChange={(e) => setBusinessIdType(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="e.g. VAT / Company ID"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Business ID value
              <input
                value={businessIdValue}
                onChange={(e) => setBusinessIdValue(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="ID value"
              />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Billing address
              <textarea
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                className="mt-2 min-h-[90px] w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder="Full billing address"
              />
            </label>
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={saveChanges}
            disabled={saving || !isDirty}
            className="flex min-w-[120px] h-[38px] items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              "Save updates"
            )}
          </button>
        </div>
      </div>
    </EmployerDashboardShell>
  );
}
