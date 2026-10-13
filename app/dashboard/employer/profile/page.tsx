"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft2, Camera, ExportCircle, Minus, Status, TaskSquare, TickCircle } from "@/lib/iconsax";
import { Loader2, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";

import HelpHint from "@/app/components/HelpHint";
import { ImageCropDialog } from "@/app/components/ImageCropDialog";
import { ProfileSelect } from "@/app/components/ProfileSelect";
import { EmployerProfileSkeleton } from "@/app/components/ProfilePageSkeleton";
import RequiredAsterisk from "@/app/components/RequiredAsterisk";
import RequiredFieldsHint from "@/app/components/RequiredFieldsHint";
import { INDUSTRY_OPTIONS } from "@/lib/industries";
import ProfileScoreRing from "../../components/ProfileScoreRing";
import { scrollToProfileTarget } from "../../components/profile-nav";
import { useSession } from "../../components/SessionProvider";
import { peekCachedJson, primeCachedJson, useCachedJson } from "../../components/use-cached-json";

const COMPANY_SIZE_META = [
  { value: "1-10", key: "1to10" },
  { value: "11-50", key: "11to50" },
  { value: "51-200", key: "51to200" },
  { value: "201-500", key: "201to500" },
  { value: "501-1000", key: "501to1000" },
  { value: "1001+", key: "1001plus" },
] as const;

const PROFILE_URL = "/api/onboarding/employer";
// Cheap "does this employer have any job posting" probe (any status).
const JOB_COUNT_URL = "/api/jobs?countOnly=1";

type EmployerProfilePayload = {
  error?: string;
  employer?: {
    onboardingCompleted?: boolean | null;
    companyName?: string | null;
    website?: string | null;
    industry?: string | null;
    companySize?: string | null;
    hideCompanySize?: boolean | null;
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

/** Session payloads cross the RSC boundary with real Date objects; the API
 *  returns ISO strings. Normalise so both seed the form identically. */
function toIsoOrValue(value: unknown): unknown {
  return value instanceof Date ? value.toISOString() : value;
}

export default function EmployerProfilePage() {
  const t = useTranslations("employerProfile");
  const tOnb = useTranslations("onboarding.common");
  const locale = useLocale();
  const router = useRouter();
  const session = useSession();
  const cacheUserId = session?.user.id ?? null;
  const { data: jobCount } = useCachedJson<{ total: number }>(JOB_COUNT_URL);
  const hasPostings = (jobCount?.total ?? 0) > 0;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [hideCompanySize, setHideCompanySize] = useState(false);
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
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const pendingCropNameRef = useRef("");
  const companyRegistrationFileInputRef = useRef<HTMLInputElement>(null);
  const initialSnapshotRef = useRef<{
    companyName: string;
    website: string;
    industry: string;
    companySize: string;
    hideCompanySize: boolean;
    companyDescription: string;
    logoUrl: string;
    businessIdType: string;
    businessIdValue: string;
    billingEmail: string;
    billingAddress: string;
    contactName: string;
  } | null>(null);

  const industryOptions = INDUSTRY_OPTIONS;
  const companySizeOptions = useMemo(
    () => COMPANY_SIZE_META.map(({ value, key }) => ({ value, label: t(`companySize.${key}`) })),
    [t],
  );

  // Checklist always defaults to expanded — no localStorage persistence.

  // Scroll to the requested checklist section when a hash is present (e.g.
  // a step clicked in the floating profile-progress widget). Runs after
  // content mounts (when `loading` flips false) so the target exists in the
  // DOM; flashes the target and focuses its main control.
  useEffect(() => {
    if (loading) return;
    const scrollToHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (!hash) return;
      scrollToProfileTarget(hash, { focus: true });
    };
    const timer = window.setTimeout(scrollToHash, 50);
    window.addEventListener("hashchange", scrollToHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, [loading]);

  // Fills the form (and the dirty-check baseline) from a
  // GET /api/onboarding/employer payload. Only touches setters/refs.
  const applyProfilePayload = useCallback((payload: EmployerProfilePayload) => {
    const employer = payload.employer;
    if (!employer) return;
    setCompanyName(employer.companyName ?? "");
    setWebsite(employer.website ?? "");
    setIndustry(employer.industry ?? "");
    setCompanySize(employer.companySize ?? "");
    setHideCompanySize(Boolean(employer.hideCompanySize));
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
      hideCompanySize: Boolean(employer.hideCompanySize),
      companyDescription: employer.companyDescription ?? "",
      logoUrl: employer.logoUrl ?? "",
      businessIdType: employer.businessIdType ?? "",
      businessIdValue: employer.businessIdValue ?? "",
      billingEmail: employer.billingEmail ?? "",
      billingAddress: employer.billingAddress ?? "",
      contactName: employer.contactName ?? "",
    };
  }, []);

  // JSON of the payload the form was seeded from before the live response
  // arrived (client cache from an earlier visit, else the layout session),
  // or null when the form was filled from a live response.
  const seedRef = useRef<string | null>(null);
  const isDirtyRef = useRef(false);

  // Revisit / first visit: fill the form before the first paint instead of
  // showing the skeleton. The loader below still fetches and refreshes.
  useLayoutEffect(() => {
    let seed = peekCachedJson<EmployerProfilePayload>(cacheUserId, PROFILE_URL);
    if (!seed?.employer && session?.employer) {
      const sessionEmployer = Object.fromEntries(
        Object.entries(session.employer).map(([key, value]) => [key, toIsoOrValue(value)]),
      ) as EmployerProfilePayload["employer"] & { subscription?: { active?: boolean | null } | null };
      seed = {
        employer: sessionEmployer,
        subscription: sessionEmployer?.subscription ?? undefined,
      };
    }
    if (!seed?.employer) return;
    seedRef.current = JSON.stringify(seed);
    applyProfilePayload(seed);
    setLoading(false);
    // Mount-only: later cache/session changes must not touch the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      if (seedRef.current === null) setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/onboarding/employer", {
          cache: "no-store",
        });
        const payload = (await response.json()) as EmployerProfilePayload;

        if (!active) return;

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok || !payload.employer) {
          setError(payload.error ?? t("errorLoad"));
          return;
        }

        primeCachedJson(cacheUserId, PROFILE_URL, payload);
        const seeded = seedRef.current;
        if (seeded === null) {
          applyProfilePayload(payload);
        } else if (seeded !== JSON.stringify(payload) && !isDirtyRef.current) {
          // Background refresh after an instant (seeded) render: only
          // replace the values while the user hasn't started editing.
          seedRef.current = null;
          applyProfilePayload(payload);
        }
      } catch {
        if (active) setError(t("errorNetworkLoad"));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProfile();
    return () => { active = false; };
  }, [t, cacheUserId, applyProfilePayload]);

  const closeLogoCropModal = () => {
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
    }
    setCropImageSrc(null);
    setCropModalOpen(false);
    pendingCropNameRef.current = "";
  };

  const handleLogoFileChosen = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error(t("toastLogoFileSize"));
      return;
    }

    pendingCropNameRef.current = file.name;
    setCropImageSrc(URL.createObjectURL(file));
    setCropModalOpen(true);
  };

  const uploadLogoFile = async (file: File) => {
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
        throw new Error(data.error ?? t("toastUploadFailed"));
      }

      const data = (await response.json()) as { url: string };
      setLogoUrl(data.url);
      toast.success(t("toastLogoUploadOk"));
    } catch {
      toast.error(t("toastLogoUploadFail"));
      throw new Error("upload");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleCropConfirmLogo = async (file: File) => {
    await uploadLogoFile(file);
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
        toast.error(t("toastUnsupportedFile", { name: file.name }));
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error(t("toastFileTooLarge", { name: file.name }));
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
        throw new Error(data.error ?? t("toastUploadFailed"));
      }

      const submittedAt = new Date().toISOString();
      setCompanyRegistrationDocumentUrl(data.companyRegistrationDocumentUrl ?? companyRegistrationDocumentUrl);
      setCompanyRegistrationStatus(data.status ?? "PENDING");
      setCompanyRegistrationSubmittedAt(submittedAt);
      // Mirror the new registration state into the revisit cache.
      const cachedProfile = peekCachedJson<EmployerProfilePayload>(cacheUserId, PROFILE_URL);
      if (cachedProfile?.employer) {
        primeCachedJson(cacheUserId, PROFILE_URL, {
          ...cachedProfile,
          employer: {
            ...cachedProfile.employer,
            companyRegistrationDocumentUrl:
              data.companyRegistrationDocumentUrl ?? companyRegistrationDocumentUrl,
            companyRegistrationStatus: data.status ?? "PENDING",
            companyRegistrationSubmittedAt: submittedAt,
            companyRegistrationReviewedAt: null,
            companyRegistrationRejectedReason: null,
          },
        } satisfies EmployerProfilePayload);
      }
      setCompanyRegistrationReviewedAt("");
      setCompanyRegistrationRejectedReason("");
      setSelectedCompanyRegistrationFiles([]);
      toast.success(
        data.urls && data.urls.length > 1
          ? t("toastDocsUploadedPlural", { count: data.urls.length })
          : t("toastDocUploaded"),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : t("toastDocUploadFail");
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
          hideCompanySize,
          companyDescription: companyDescription.trim() || null,
          logoUrl: logoUrl || null,
          businessIdType: businessIdType.trim() || null,
          businessIdValue: businessIdValue.trim() || null,
          billingEmail: billingEmail.trim() || null,
          billingAddress: billingAddress.trim() || null,
          contactName: contactName.trim() || null,
        }),
      });

      const payload = (await response.json()) as EmployerProfilePayload;

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? t("errorSave"));
        return;
      }

      // The PATCH response has the GET shape — keep the revisit cache
      // current so the next visit doesn't seed pre-save values.
      if (payload.employer) primeCachedJson(cacheUserId, PROFILE_URL, payload);
      // Lets the profile-completion widget (and cached page data) refresh.
      window.dispatchEvent(new Event("clever-profile-updated"));

      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
      toast.success(t("toastSaveOk"));
      initialSnapshotRef.current = {
        companyName: companyName.trim(),
        website: website.trim(),
        industry,
        companySize,
        hideCompanySize,
        companyDescription: companyDescription.trim(),
        logoUrl,
        businessIdType: businessIdType.trim(),
        businessIdValue: businessIdValue.trim(),
        billingEmail: billingEmail.trim(),
        billingAddress: billingAddress.trim(),
        contactName: contactName.trim(),
      };
    } catch {
      setError(t("errorNetworkSave"));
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
      hideCompanySize !== initial.hideCompanySize ||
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
    hideCompanySize,
    companyDescription,
    logoUrl,
    businessIdType,
    businessIdValue,
    billingEmail,
    billingAddress,
    contactName,
  ]);

  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  const allRequiredComplete = companyName.trim().length > 0 && logoUrl.trim().length > 0;
  const companyRegistrationStatusUi = useMemo<
    Record<
      "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED",
      { label: string; className: string }
    >
  >(
    () => ({
      NOT_SUBMITTED: { label: t("statusNotSubmitted"), className: "bg-slate-100 text-slate-600" },
      PENDING: { label: t("statusPending"), className: "bg-amber-100 text-amber-700" },
      VERIFIED: { label: t("statusVerified"), className: "bg-emerald-100 text-emerald-700" },
      REJECTED: { label: t("statusRejected"), className: "bg-red-100 text-red-700" },
    }),
    [t],
  );
  const submittedAtLabel = companyRegistrationSubmittedAt
    ? new Date(companyRegistrationSubmittedAt).toLocaleDateString(locale)
    : "-";
  const reviewedAtLabel = companyRegistrationReviewedAt
    ? new Date(companyRegistrationReviewedAt).toLocaleDateString(locale)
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
      {
        id: "companyProfile",
        label: t("checklistCompanyProfile"),
        completed: employerOnboardingCompleted || allRequiredComplete,
        target: "profile-company",
      },
      {
        id: "uploadLogo",
        label: t("checklistUploadLogo"),
        completed: logoUrl.trim().length > 0,
        target: "profile-logo",
      },
      {
        id: "companyRegistration",
        label: t("checklistCompanyRegistration"),
        completed: companyRegistrationStatus === "VERIFIED",
        target: "profile-registration",
      },
      {
        id: "postFirstAd",
        label: t("checklistPostFirstAd"),
        completed: hasPostings,
        action: "createJob" as const,
      },
    ],
    [
      allRequiredComplete,
      companyRegistrationStatus,
      employerOnboardingCompleted,
      hasPostings,
      logoUrl,
      t,
    ],
  );
  const employerChecklistCompletedCount = employerChecklistItems.filter((item) => item.completed).length;

  if (loading) {
    return <EmployerProfileSkeleton />;
  }

  return (
    <>
      <div className="space-y-6 px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8" dir="rtl">
        <div className="text-right">
          <h1 className="text-xl font-semibold text-slate-900">{t("pageTitle")}</h1>
          <p className="text-sm text-slate-600">{t("pageSubtitle")}</p>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        <section id="profile-company" className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                {t("companySectionTitle")}
                <HelpHint hint={t("companySectionTooltip")} />
              </h2>
              <p className="mt-1 text-sm text-slate-600">{t("companySectionHint")}</p>
            </div>
            <RequiredFieldsHint />
          </div>

          <div className="mt-4 flex flex-col items-center">
            <div id="profile-logo" className="relative group h-24 w-24 scroll-mt-24 rounded-full">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoFileChosen}
              />
              <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-slate-200 bg-gradient-to-br from-slate-100 to-slate-200">
                {uploadingLogo ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-[#2146f5]" />
                  </div>
                ) : logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={t("logoAlt")}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect fill='%23e2e8f0' width='96' height='96'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='12'%3ELogo%3C/text%3E%3C/svg%3E";
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <span className="text-lg font-medium text-slate-400">{t("logoPlaceholder")}</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                data-profile-focus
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
            <p className="mt-3 text-xs text-slate-500">{t("logoFormatsHint")}</p>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              {t("labelCompanyName")} <RequiredAsterisk />
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("placeholderCompanyName")}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              {t("labelWebsite")}
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("placeholderWebsite")}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              {t("labelIndustry")}
              <ProfileSelect
                value={industry}
                options={industryOptions}
                onChange={setIndustry}
                placeholder={t("placeholderSelect")}
                aria-label={t("ariaIndustry")}
              />
            </label>

            <div className="text-sm font-medium text-slate-700">
              <label className="block">
                {t("labelCompanySize")}
                <ProfileSelect
                  value={companySize}
                  options={companySizeOptions}
                  onChange={setCompanySize}
                  placeholder={t("placeholderSelect")}
                  aria-label={t("ariaCompanySize")}
                />
              </label>
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={hideCompanySize}
                  onChange={(event) => setHideCompanySize(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]/30"
                />
                <span>{t("labelHideCompanySize")}</span>
                <HelpHint hint={t("hideCompanySizeHint")} />
              </label>
            </div>
          </div>

          <label className="mt-4 block text-sm font-medium text-slate-700 md:col-span-2">
            {t("labelCompanyDescription")}
            <textarea
              value={companyDescription}
              onChange={(e) => setCompanyDescription(e.target.value)}
              className="mt-2 min-h-[110px] w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              placeholder={t("placeholderCompanyDescription")}
            />
          </label>
        </section>

        <section id="profile-billing" className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">{t("billingSectionTitle")}</h2>
          <p className="mt-1 text-sm text-slate-600">{t("billingSectionHint")}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              {t("labelContactName")}
              <input
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("placeholderContactName")}
              />
            </label>
            {/* Contact phone number sits next to the primary contact name —
                it's a property of the contact person, not a billing detail,
                so it belongs above the billing email / company ID fields. */}
            <label className="text-sm font-medium text-slate-700">
              {t("labelBusinessIdValue")}
              <input
                type="tel"
                value={businessIdValue}
                onChange={(e) => setBusinessIdValue(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("placeholderBusinessIdValue")}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              {t("labelBillingEmail")}
              <input
                type="email"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("placeholderBillingEmail")}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              {t("labelBusinessIdType")}
              <input
                value={businessIdType}
                onChange={(e) => setBusinessIdType(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("placeholderBusinessIdType")}
              />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              {t("labelBillingAddress")}
              <textarea
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                className="mt-2 min-h-[90px] w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                placeholder={t("placeholderBillingAddress")}
              />
            </label>
          </div>
        </section>
        <section id="profile-registration" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t("registrationSectionTitle")}</h2>
              <p className="mt-1 text-sm text-slate-600">{t("registrationSectionHint")}</p>
            </div>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${companyRegistrationStatusUi[companyRegistrationStatus].className}`}
            >
              {companyRegistrationStatusUi[companyRegistrationStatus].label}
            </span>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
            <div className="rounded-xl border border-[#2146f5]/25 bg-gradient-to-br from-[#eef2ff] to-white p-5">
              <p className="text-sm font-semibold text-slate-900">{t("registrationUploadTitle")}</p>
              <p className="mt-1 text-sm text-slate-600">{t("registrationFormatsHint")}</p>
              {selectedCompanyRegistrationFiles.length === 0 ? (
                <button
                  type="button"
                  onClick={() => companyRegistrationFileInputRef.current?.click()}
                  disabled={uploadingCompanyRegistrationDocument}
                  className="mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                >
                  <UploadCloud className="h-4 w-4" />
                  {t("registrationSelectFiles")}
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
                  <p className="text-xs font-medium text-slate-500">{t("registrationSelectedFiles")}</p>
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
                          aria-label={t("removeFileAria", { name: file.name })}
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
                      t("registrationUploadSelected")
                    )}
                  </button>
                </div>
              ) : null}
              <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs font-medium text-slate-500">{t("registrationUploadedFiles")}</p>
                {uploadedCompanyRegistrationUrls.length === 0 ? (
                  <p className="mt-1 text-sm text-slate-700">{t("registrationNoDocument")}</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {uploadedCompanyRegistrationUrls.map((url, index) => (
                      <div
                        key={`${url}-${index}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm text-slate-700"
                      >
                        <span className="truncate">{t("registrationDocumentN", { n: index + 1 })}</span>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#2146f5] hover:underline"
                        >
                          <span className="mt-1">{t("registrationViewFile")}</span>
                          <ExportCircle className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3">
                <p className="text-xs font-medium text-slate-500">{t("labelSubmittedAt")}</p>
                <p className="mt-1 text-sm font-medium text-slate-700">{submittedAtLabel}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#F6F8FC] px-4 py-3">
                <p className="text-xs font-medium text-slate-500">{t("labelReviewedAt")}</p>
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

        <div className="sticky bottom-4 z-30 mt-6 flex items-center justify-start gap-3">
          <button
            type="button"
            onClick={saveChanges}
            disabled={saving || !isDirty}
            className="flex min-w-[140px] h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(33,70,245,0.35)] transition hover:bg-[#1b39c7] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              t("saveUpdates")
            )}
          </button>
        </div>
        <div
          className="pointer-events-none fixed bottom-6 left-10 z-40 h-14 w-14 overflow-visible"
          aria-live="polite"
        >
          <div
            className={`absolute bottom-0 left-0 w-[360px] max-w-[calc(100vw-3rem)] origin-bottom-left overflow-hidden rounded-2xl border border-slate-300/80 bg-slate-50 p-5 max-sm:p-4 text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] backdrop-blur transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${profileChecklistExpanded
              ? "pointer-events-auto z-20 translate-y-0 scale-100 opacity-100"
              : "pointer-events-none z-0 translate-y-2 scale-[0.94] opacity-0"
              }`}
            role="region"
            aria-label={t("checklistAriaRegion")}
            aria-hidden={!profileChecklistExpanded}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-semibold leading-tight text-slate-900 max-sm:text-[22px]">{t("checklistTitle")}</p>
                <p className="mt-1 text-xs font-medium text-slate-500 max-sm:text-sm">{t("profileScoreHint")}</p>
              </div>
              <button
                type="button"
                onClick={() => setProfileChecklistExpanded(false)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
                aria-expanded="true"
                aria-controls="employer-profile-checklist-panel"
                title={t("checklistHideTitle")}
              >
                <Minus className="h-4 w-4" aria-hidden />
                <span className="sr-only">{t("checklistHideSr")}</span>
              </button>
            </div>
            {(() => {
              const employerScore = employerChecklistItems.length > 0
                ? Math.round((employerChecklistCompletedCount / employerChecklistItems.length) * 100)
                : 0;
              return (
                <div className="mt-4 flex flex-col items-center gap-1 max-sm:mt-3">
                  <ProfileScoreRing score={employerScore} label={t("profileScoreLabel")} mobileTextBoostPx={2} />
                  <p className="text-xs font-medium text-slate-500 max-sm:text-sm">{t("profileScoreLabel")}</p>
                </div>
              );
            })()}
            <div id="employer-profile-checklist-panel" className="mt-4 space-y-2 max-sm:mt-3 max-sm:space-y-1.5">
              {employerChecklistItems.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if ("action" in item && item.action === "createJob") {
                      router.push("/dashboard/employer?createJob=1");
                      return;
                    }
                    if ("target" in item && item.target) {
                      scrollToProfileTarget(item.target, { focus: true });
                    }
                  }}
                  className={`group flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-right transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 max-sm:py-2 ${item.completed
                    ? "border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80"
                    : "border-slate-200 bg-slate-50/90 hover:border-[#2146f5]/40 hover:bg-white"
                    }`}
                >
                  <p className={`min-w-0 text-sm max-sm:text-base ${item.completed ? "font-semibold text-slate-900" : "text-slate-600 group-hover:text-slate-900"}`}>
                    {index + 1}. {item.label}
                  </p>
                  <span className="flex shrink-0 items-center gap-1">
                    {item.completed ? (
                      <TickCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Status className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#2146f5]" />
                    )}
                    <ArrowLeft2
                      className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-[#2146f5]"
                      aria-hidden
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProfileChecklistExpanded(true)}
            className={`absolute bottom-0 left-0 flex h-14 w-14 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.16)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer ${profileChecklistExpanded
              ? "pointer-events-none z-0 scale-90 opacity-0"
              : "pointer-events-auto z-20 scale-100 opacity-100"
              }`}
            aria-expanded="false"
            aria-label={t("checklistShowAria")}
            title={t("checklistShowTitle")}
          >
            <TaskSquare className="h-6 w-6" aria-hidden />
            {employerChecklistCompletedCount < employerChecklistItems.length ? (
              <span className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2146f5] px-1 text-[10px] font-bold leading-none text-white">
                {employerChecklistItems.length - employerChecklistCompletedCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      <ImageCropDialog
        open={cropModalOpen}
        imageSrc={cropImageSrc}
        sourceFileName={pendingCropNameRef.current}
        onDismiss={closeLogoCropModal}
        onConfirm={handleCropConfirmLogo}
        title={tOnb("cropAdjustLogo")}
        zoomLabel={tOnb("cropZoom")}
        applyLabel={tOnb("cropApply")}
        cancelLabel={tOnb("cropCancel")}
        uploadingLabel={tOnb("uploading")}
        dir="rtl"
        titleId="employer-profile-logo-crop-title"
      />
    </>
  );
}
