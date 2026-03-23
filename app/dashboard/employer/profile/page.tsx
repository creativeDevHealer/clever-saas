"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Circle,
  ExternalLink,
  ListChecks,
  Loader2,
  UploadCloud,
  X,
} from "lucide-react";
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

const EMPLOYER_PROFILE_CHECKLIST_EXPANDED_KEY = "clever-employer-profile-checklist-expanded";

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
  const [companyRegistrationDocumentUrl, setCompanyRegistrationDocumentUrl] = useState("");
  const [companyRegistrationStatus, setCompanyRegistrationStatus] = useState<
    "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED"
  >("NOT_SUBMITTED");
  const [companyRegistrationSubmittedAt, setCompanyRegistrationSubmittedAt] = useState("");
  const [companyRegistrationReviewedAt, setCompanyRegistrationReviewedAt] = useState("");
  const [companyRegistrationRejectedReason, setCompanyRegistrationRejectedReason] = useState("");
  const [uploadingCompanyRegistrationDocument, setUploadingCompanyRegistrationDocument] = useState(false);
  const [selectedCompanyRegistrationFiles, setSelectedCompanyRegistrationFiles] = useState<File[]>([]);
  const [employerOnboardingCompleted, setEmployerOnboardingCompleted] = useState(false);
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [profileChecklistExpanded, setProfileChecklistExpanded] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const companyRegistrationFileInputRef = useRef<HTMLInputElement>(null);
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
    try {
      const stored = window.localStorage.getItem(EMPLOYER_PROFILE_CHECKLIST_EXPANDED_KEY);
      if (stored !== null) {
        setProfileChecklistExpanded(stored === "true");
      }
    } catch {
      /* ignore */
    }
  }, []);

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
            onboardingCompleted?: boolean | null;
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
            companyRegistrationDocumentUrl?: string | null;
            companyRegistrationStatus?: "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED" | null;
            companyRegistrationSubmittedAt?: string | null;
            companyRegistrationReviewedAt?: string | null;
            companyRegistrationRejectedReason?: string | null;
          };
          subscription?: {
            active?: boolean | null;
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
        setCompanyRegistrationDocumentUrl(employer.companyRegistrationDocumentUrl ?? "");
        setCompanyRegistrationStatus(employer.companyRegistrationStatus ?? "NOT_SUBMITTED");
        setCompanyRegistrationSubmittedAt(employer.companyRegistrationSubmittedAt ?? "");
        setCompanyRegistrationReviewedAt(employer.companyRegistrationReviewedAt ?? "");
        setCompanyRegistrationRejectedReason(employer.companyRegistrationRejectedReason ?? "");
        setEmployerOnboardingCompleted(Boolean(employer.onboardingCompleted));
        setSubscriptionActive(Boolean(payload.subscription?.active));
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

  const handleCompanyRegistrationFileSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const allowedExtensions = [".pdf", ".doc", ".docx"];
    const validFiles: File[] = [];
    for (const file of files) {
      const fileName = file.name.toLowerCase();
      const hasAllowedExtension = allowedExtensions.some((ext) => fileName.endsWith(ext));
      if (!hasAllowedExtension) {
        toast.error(`Unsupported file type: ${file.name}`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`File is too large: ${file.name}`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length > 0) {
      setSelectedCompanyRegistrationFiles((prev) => {
        const known = new Set(prev.map((f) => `${f.name}-${f.size}-${f.lastModified}`));
        const merged = [...prev];
        for (const file of validFiles) {
          const key = `${file.name}-${file.size}-${file.lastModified}`;
          if (!known.has(key)) {
            merged.push(file);
            known.add(key);
          }
        }
        return merged;
      });
    }
    event.target.value = "";
  };

  const removeSelectedCompanyRegistrationFile = (indexToRemove: number) => {
    setSelectedCompanyRegistrationFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const uploadSelectedCompanyRegistrationFiles = async () => {
    if (uploadingCompanyRegistrationDocument || selectedCompanyRegistrationFiles.length === 0) return;

    setUploadingCompanyRegistrationDocument(true);
    try {
      const formData = new FormData();
      for (const file of selectedCompanyRegistrationFiles) {
        formData.append("files", file);
      }

      const response = await fetch("/api/uploads/company-registration", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as {
        error?: string;
        urls?: string[];
        companyRegistrationDocumentUrl?: string;
        status?: "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED";
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Upload failed");
      }

      setCompanyRegistrationDocumentUrl(data.companyRegistrationDocumentUrl ?? companyRegistrationDocumentUrl);
      setCompanyRegistrationStatus(data.status ?? "PENDING");
      setCompanyRegistrationSubmittedAt(new Date().toISOString());
      setCompanyRegistrationReviewedAt("");
      setCompanyRegistrationRejectedReason("");
      setSelectedCompanyRegistrationFiles([]);
      toast.success(
        data.urls && data.urls.length > 1
          ? `${data.urls.length} company documents uploaded`
          : "Company document uploaded",
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to upload document";
      toast.error(message);
    } finally {
      setUploadingCompanyRegistrationDocument(false);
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
  const companyRegistrationStatusUi: Record<
    "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED",
    { label: string; className: string }
  > = {
    NOT_SUBMITTED: { label: "Not submitted", className: "bg-slate-100 text-slate-600" },
    PENDING: { label: "Pending verification", className: "bg-amber-100 text-amber-700" },
    VERIFIED: { label: "Verified", className: "bg-emerald-100 text-emerald-700" },
    REJECTED: { label: "Rejected", className: "bg-red-100 text-red-700" },
  };
  const submittedAtLabel = companyRegistrationSubmittedAt
    ? new Date(companyRegistrationSubmittedAt).toLocaleDateString()
    : "-";
  const reviewedAtLabel = companyRegistrationReviewedAt
    ? new Date(companyRegistrationReviewedAt).toLocaleDateString()
    : "-";
  const uploadedCompanyRegistrationUrls = companyRegistrationDocumentUrl
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
  const employerBusinessBillingCompleted =
    contactName.trim().length > 0 &&
    billingEmail.trim().length > 0 &&
    billingAddress.trim().length > 0 &&
    businessIdType.trim().length > 0 &&
    businessIdValue.trim().length > 0;
  const employerChecklistItems = useMemo(
    () => [
      { label: "Company profile", completed: employerOnboardingCompleted || allRequiredComplete },
      { label: "Business & billing details", completed: employerBusinessBillingCompleted },
      { label: "Company registration", completed: companyRegistrationStatus === "VERIFIED" },
      { label: "Payment & Subscription", completed: subscriptionActive },
    ],
    [
      allRequiredComplete,
      companyRegistrationStatus,
      employerBusinessBillingCompleted,
      employerOnboardingCompleted,
      subscriptionActive,
    ],
  );
  const employerChecklistCompletedCount = employerChecklistItems.filter((item) => item.completed).length;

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
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Company registration</h2>
              <p className="mt-1 text-sm text-slate-600">
                Upload a company registration document for verification.
              </p>
            </div>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${companyRegistrationStatusUi[companyRegistrationStatus].className}`}
            >
              {companyRegistrationStatusUi[companyRegistrationStatus].label}
            </span>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
            <div className="rounded-xl border border-[#2146f5]/25 bg-gradient-to-br from-[#eef2ff] to-white p-5">
              <p className="text-sm font-semibold text-slate-900">Upload registration document</p>
              <p className="mt-1 text-sm text-slate-600">
                Supported formats: PDF, DOC, DOCX. Maximum size: 10MB.
              </p>
              {selectedCompanyRegistrationFiles.length === 0 ? (
                <button
                  type="button"
                  onClick={() => companyRegistrationFileInputRef.current?.click()}
                  disabled={uploadingCompanyRegistrationDocument}
                  className="mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                >
                  <UploadCloud className="h-4 w-4" />
                  Select company documents
                </button>
              ) : null}
              <input
                ref={companyRegistrationFileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                multiple
                onChange={handleCompanyRegistrationFileSelection}
              />
              {selectedCompanyRegistrationFiles.length > 0 ? (
                <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
                  <p className="text-xs font-medium text-slate-500">Selected files</p>
                  <div className="mt-2 space-y-2">
                    {selectedCompanyRegistrationFiles.map((file, index) => (
                      <div
                        key={`${file.name}-${file.size}-${file.lastModified}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm text-slate-700"
                      >
                        <span className="truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => removeSelectedCompanyRegistrationFile(index)}
                          disabled={uploadingCompanyRegistrationDocument}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
                          aria-label={`Remove ${file.name}`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={uploadSelectedCompanyRegistrationFiles}
                    disabled={uploadingCompanyRegistrationDocument}
                    className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                  >
                    {uploadingCompanyRegistrationDocument ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </>
                    ) : (
                      "Upload selected files"
                    )}
                  </button>
                </div>
              ) : null}
              <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs font-medium text-slate-500">Uploaded files</p>
                {uploadedCompanyRegistrationUrls.length === 0 ? (
                  <p className="mt-1 text-sm text-slate-700">No document uploaded yet</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {uploadedCompanyRegistrationUrls.map((url, index) => (
                      <div
                        key={`${url}-${index}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm text-slate-700"
                      >
                        <span className="truncate">Document {index + 1}</span>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#2146f5] hover:underline"
                        >
                          <span className="mt-1">View file</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3">
                <p className="text-xs font-medium text-slate-500">Submitted at</p>
                <p className="mt-1 text-sm font-medium text-slate-700">{submittedAtLabel}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3">
                <p className="text-xs font-medium text-slate-500">Reviewed at</p>
                <p className="mt-1 text-sm font-medium text-slate-700">{reviewedAtLabel}</p>
              </div>
            </div>
          </div>
          {companyRegistrationStatus === "REJECTED" && companyRegistrationRejectedReason ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {companyRegistrationRejectedReason}
            </div>
          ) : null}
        </section>

        <div className="flex items-center justify-start gap-3">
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
        <div
          className="pointer-events-none fixed bottom-6 left-10 z-40 h-14 w-14 overflow-visible"
          aria-live="polite"
        >
          <div
            className={`absolute bottom-0 left-0 w-[360px] max-w-[calc(100vw-3rem)] origin-bottom-left overflow-hidden rounded-2xl border border-slate-300/80 bg-slate-50 p-5 text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] backdrop-blur transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${profileChecklistExpanded
              ? "pointer-events-auto z-20 translate-y-0 scale-100 opacity-100"
              : "pointer-events-none z-0 translate-y-2 scale-[0.94] opacity-0"
              }`}
            role="region"
            aria-label="רשימת השלמת פרופיל"
            aria-hidden={!profileChecklistExpanded}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-semibold leading-tight text-slate-900">Complete your profile checklist</p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {employerChecklistCompletedCount}/{employerChecklistItems.length} completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileChecklistExpanded(false);
                  try {
                    localStorage.setItem(EMPLOYER_PROFILE_CHECKLIST_EXPANDED_KEY, "false");
                  } catch {
                    /* ignore */
                  }
                }}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
                aria-expanded="true"
                aria-controls="employer-profile-checklist-panel"
                title="הסתר רשימה"
              >
                <X className="h-4 w-4" aria-hidden />
                <span className="sr-only">הסתר רשימת השלמת פרופיל</span>
              </button>
            </div>
            <div id="employer-profile-checklist-panel" className="mt-4 space-y-2">
              {employerChecklistItems.map((item, index) => (
                <div
                  key={item.label}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 transition-colors ${item.completed
                    ? "border-emerald-200 bg-emerald-50/80"
                    : "border-slate-200 bg-slate-50/90"
                    }`}
                >
                  <p className={`text-sm ${item.completed ? "font-semibold text-slate-900" : "text-slate-600"}`}>
                    {index + 1}. {item.label}
                  </p>
                  {item.completed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setProfileChecklistExpanded(true);
              try {
                localStorage.setItem(EMPLOYER_PROFILE_CHECKLIST_EXPANDED_KEY, "true");
              } catch {
              }
            }}
            className={`absolute bottom-0 left-0 flex h-14 w-14 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer ${profileChecklistExpanded
              ? "pointer-events-none z-0 scale-90 opacity-0"
              : "pointer-events-auto z-20 scale-100 opacity-100"
              }`}
            aria-expanded="false"
            aria-label="הצג רשימת השלמת פרופיל"
            title="הצג רשימת השלמת פרופיל"
          >
            <ListChecks className="h-6 w-6" aria-hidden />
            {employerChecklistCompletedCount < employerChecklistItems.length ? (
              <span className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2146f5] px-1 text-[10px] font-bold leading-none text-white">
                {employerChecklistItems.length - employerChecklistCompletedCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>
    </EmployerDashboardShell>
  );
}
