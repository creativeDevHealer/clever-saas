"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AddCircle, MinusCirlce, Send2, TickCircle } from "@/lib/iconsax";
import { Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { PROFILE_REQUIRED_GUIDE_HREF } from "@/app/dashboard/components/profile-nav";

import { getIsraeliCityDisplayLabel } from "@/lib/israeli-cities";
import { translateCriterionList, translateCriterionValue } from "@/lib/matching-criteria-labels";
import { useHistoryBackToClose } from "@/lib/use-history-back-to-close";

type CandidateJobDetailsModalProps = {
  isOpen: boolean;
  jobId: string | null;
  onClose: () => void;
  onApplied?: (jobId: string) => void;
  /**
   * Optional override for the Apply button. When provided, the parent
   * is expected to handle the apply flow (typically by opening an
   * apply-with-note modal). When omitted, the modal falls back to its
   * internal direct-apply implementation that posts with `note: null`.
   */
  onApply?: (jobId: string) => void;
  onNotRelevantChange?: (jobId: string, notRelevant: boolean) => void;
};

export default function CandidateJobDetailsModal({
  isOpen,
  jobId,
  onClose,
  onApplied,
  onApply,
  onNotRelevantChange,
}: CandidateJobDetailsModalProps) {
  const t = useTranslations("candidateJobDetails");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const tm = useTranslations("matchingCriteria");
  const tEmployer = useTranslations("employerProfile");
  const locale = useLocale();
  const tJobView = useTranslations("employerJobView");

  // Training-program is stored as "Yes"/"No" (or free text). Localize the
  // boolean values so they don't surface as English inside the RTL view.
  const localizeTraining = (value: string): string => {
    const lower = value.trim().toLowerCase();
    if (lower === "yes" || lower === "y") return tJobView("trainingProgram.yes");
    if (lower === "no" || lower === "n") return tJobView("trainingProgram.no");
    return value;
  };

  // Employer industry is stored as the raw English label (e.g. "Recruitment").
  // Map back to the slug used in `employerProfile.industry.*` so the candidate
  // sees the localized name. Mirrors INDUSTRY_META in the employer pages.
  const INDUSTRY_VALUE_TO_KEY: Record<string, string> = {
    "Software Engineering": "softwareEngineering",
    "Healthcare": "healthcare",
    "Finance & Banking": "financeBanking",
    "Retail": "retail",
    "Manufacturing": "manufacturing",
    "Professional Services": "professionalServices",
    "Media & Communications": "mediaCommunications",
    "Education": "education",
    "Real Estate": "realEstate",
    "Energy & Utilities": "energyUtilities",
    "Transportation & Logistics": "transportationLogistics",
    "Hospitality": "hospitality",
    "Construction": "construction",
    "Training & Courses": "trainingsAndCourses",
    "Sports & Lifestyle": "sportsAndLifestyle",
    "Personal Development": "personalDevelopment",
    "Digital Marketing": "digitalMarketing",
    "Business Advisory": "businessAdvisory",
    "Recruitment": "recruitment",
    "IT & Computing": "computing",
    "E-commerce": "ecommerce",
    "Other": "other",
  };
  const localizeIndustry = (value: string): string => {
    const key = INDUSTRY_VALUE_TO_KEY[value];
    if (!key) return value;
    try {
      return tEmployer(`industry.${key}` as never);
    } catch {
      return value;
    }
  };
  // Employers often enter websites without a scheme ("example.com").
  // Prepend https:// so the anchor doesn't resolve relative to our own
  // origin and open as `/example.com`.
  const normalizeWebsiteUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return trimmed;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  };
  const [shouldRender, setShouldRender] = useState(false);
  const [visible, setVisible] = useState(false);
  const [jobDetails, setJobDetails] = useState<Record<string, unknown> | null>(null);
  const [loadingJobDetails, setLoadingJobDetails] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [notRelevant, setNotRelevant] = useState(false);
  const [togglingNotRelevant, setTogglingNotRelevant] = useState(false);
  const [applied, setApplied] = useState(false);
  const [applying, setApplying] = useState(false);

  const apply = useCallback(async () => {
    if (!jobId || applying || applied) return;
    setApplying(true);
    try {
      const res = await fetch(`/api/jobs/${jobId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: null }),
      });
      if (res.status === 401) {
        window.location.href = "/";
        return;
      }
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as
          | { error?: string; code?: string }
          | null;
        if (payload?.code === "PROFILE_INCOMPLETE") {
          toast.warning(tCommon("profileIncompleteToast"), {
          action: { label: tCommon("profileIncompleteAction"), onClick: () => router.push(PROFILE_REQUIRED_GUIDE_HREF) },
        });
          return;
        }
        toast.error(payload?.error ?? t("applyFailed"));
        return;
      }
      setApplied(true);
      toast.success(t("applied"));
      onApplied?.(jobId);
    } catch {
      toast.error(t("applyFailed"));
    } finally {
      setApplying(false);
    }
  }, [jobId, applying, applied, t, tCommon, onApplied]);

  const toggleNotRelevant = useCallback(async () => {
    if (!jobId || togglingNotRelevant) return;
    const nextValue = !notRelevant;
    setTogglingNotRelevant(true);
    // Optimistic — flip and revert on failure.
    setNotRelevant(nextValue);
    onNotRelevantChange?.(jobId, nextValue);
    try {
      const res = await fetch("/api/candidate/jobs/not-relevant", {
        method: nextValue ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      if (!res.ok) throw new Error("failed");
    } catch {
      setNotRelevant(!nextValue);
      onNotRelevantChange?.(jobId, !nextValue);
      toast.error(t("notRelevantFailed"));
    } finally {
      setTogglingNotRelevant(false);
    }
  }, [jobId, notRelevant, togglingNotRelevant, t, onNotRelevantChange]);

  const formatSalesInteractionFormat = useCallback(
    (value: string | null | undefined) => translateCriterionList(tm, "salesFormat", value) || "-",
    [tm],
  );

  useLayoutEffect(() => {
    if (isOpen && jobId) {
      setLoadingJobDetails(true);
      setFetchFailed(false);
      setJobDetails(null);
    }
  }, [isOpen, jobId]);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setVisible(true);
        });
      });
    } else {
      setVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      const t = setTimeout(() => setJobDetails(null), 300);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !jobId) {
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          cache: "no-store",
        });

        const payload = (await response.json()) as {
          error?: string;
          code?: string;
          job?: Record<string, unknown>;
        };

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok || !payload.job) {
          if (!cancelled) {
            setFetchFailed(true);
            if (response.status === 403 && payload.code === "JOB_ACCESS_REVOKED") {
              toast.error(t("toastAccessRevoked"));
            } else {
              toast.error(payload.error ?? t("toastLoadFailed"));
            }
          }
          return;
        }

        if (!cancelled) {
          setJobDetails(payload.job);
          // The /api/jobs/[id] endpoint returns `notRelevant` and
          // `appliedByCurrentCandidate` only for candidate viewers — fall
          // back to false on any other caller.
          setNotRelevant(Boolean((payload.job as { notRelevant?: boolean })?.notRelevant));
          setApplied(Boolean((payload.job as { appliedByCurrentCandidate?: boolean })?.appliedByCurrentCandidate));
        }
      } catch {
        if (!cancelled) {
          setFetchFailed(true);
          toast.error(t("toastNetwork"));
        }
      } finally {
        if (!cancelled) {
          setLoadingJobDetails(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, jobId, t]);

  // Bind device Back / browser Back to close THIS modal instead of
  // navigating the underlying jobs page away.
  const { requestClose } = useHistoryBackToClose(isOpen, onClose);
  const handleClose = () => {
    requestClose();
  };

  if (!shouldRender) {
    return null;
  }

  const jd = jobDetails as {
    title?: string;
    description?: string;
    keyResponsibilities?: string;
    minimumRequirements?: string;
    workLocation?: string;
    adVisibility?: string;
    salesInteractionFormat?: string;
    employmentType?: string;
    employmentScope?: string;
    jobRegion?: string;
    languagesRequired?: string;
    leadOrigin?: string;
    requiredExperience?: string;
    customerTypes?: string;
    baseSalary?: number;
    averageTotalCompensation?: number;
    maximumTotalCompensation?: number;
    totalSalary?: number;
    productsServicesSold?: string;
    trainingProgramAvailable?: string;
    trainingProgramDuration?: string;
    salesRepBenefitsPerks?: string;
    employer?: {
      companyName?: string;
      companyAnonymous?: boolean;
      logoUrl?: string;
      industry?: string;
      website?: string | null;
      companySize?: string | null;
      companyDescription?: string | null;
      user?: { fullName?: string };
    };
  } | null;

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center sm:items-center sm:p-4">
      <button
        className={`absolute inset-0 cursor-default bg-[#0b102c]/55 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}
        type="button"
        onClick={handleClose}
        aria-label={t("closeModal")}
      />
      <div
        className={`relative z-10 flex h-full w-full flex-col bg-white text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] overflow-hidden transition-all duration-300 sm:h-auto sm:max-h-[90vh] sm:max-w-4xl sm:rounded-[32px] ${visible
          ? "translate-y-0 sm:scale-100 opacity-100"
          : "translate-y-4 sm:scale-95 opacity-0"
          }`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-6 flex-shrink-0" dir="rtl">
          <div className="flex flex-1 items-start gap-4">
            <div className="flex-1 text-right">
              <h2 className="text-xl font-semibold">{t("headerTitle")}</h2>
              {loadingJobDetails ? (
                <div className="mt-1 h-4 w-32 animate-pulse rounded bg-slate-200" />
              ) : (
                <p className="mt-1 text-sm text-slate-600">{jd?.title ?? ""}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="flex-shrink-0 cursor-pointer rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-50"
            aria-label={t("close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {loadingJobDetails ? (
            <div className="space-y-6" dir="rtl">
              <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6">
                <div className="mb-4 h-5 w-40 rounded bg-slate-200" />
                <div className="space-y-2">
                  <div className="h-4 w-full rounded bg-slate-200" />
                  <div className="h-4 w-5/6 rounded bg-slate-200" />
                </div>
              </div>
              <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6">
                <div className="mb-4 h-5 w-32 rounded bg-slate-200" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="h-3 w-20 rounded bg-slate-200" />
                    <div className="h-4 w-40 rounded bg-slate-200" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 w-16 rounded bg-slate-200" />
                    <div className="h-4 w-48 rounded bg-slate-200" />
                  </div>
                </div>
              </div>
            </div>
          ) : jd ? (
            <div className="space-y-4" dir="rtl">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <h3 className="mb-3 text-base font-semibold text-slate-900">{t("sectionJobInfo")}</h3>
                <div className="space-y-3">
                  {/* Short scalar fields share a 2-col grid so they don't
                      each occupy a near-empty row. Long-form text stays
                      full-width below. */}
                  <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelTitle")}</p>
                      <p className="mt-1 text-sm text-slate-900">{jd.title}</p>
                    </div>
                    {jd.workLocation ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">{t("labelLocation")}</p>
                        <p className="mt-1 text-sm text-slate-900">{getIsraeliCityDisplayLabel(String(jd.workLocation), locale)}</p>
                      </div>
                    ) : null}
                  </div>
                  {jd.description ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelDescription")}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.description)}</p>
                    </div>
                  ) : null}
                  {jd.keyResponsibilities ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelKeyResponsibilities")}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.keyResponsibilities)}</p>
                    </div>
                  ) : null}
                  {jd.minimumRequirements ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelMinimumRequirements")}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.minimumRequirements)}</p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <h3 className="mb-3 text-base font-semibold text-slate-900">{t("sectionCompany")}</h3>
                <div className="space-y-3">
                  {!loadingJobDetails &&
                    jd &&
                    jd.adVisibility !== "Anonymous" &&
                    !jd.employer?.companyAnonymous &&
                    jd.employer?.logoUrl ? (
                    <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl border-2 border-slate-200">
                      <img
                        src={String(jd.employer.logoUrl)}
                        alt={jd.employer.companyName || t("labelLogoAlt")}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    </div>
                  ) : null}
                  {/* Short company fields packed two-up; description spans
                      full width below. */}
                  <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {jd.adVisibility !== "Anonymous" &&
                      !jd.employer?.companyAnonymous &&
                      (jd.employer?.companyName || jd.employer?.user?.fullName) ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">{t("labelCompany")}</p>
                        <p className="mt-1 text-sm text-slate-900">
                          {jd.employer!.companyName ?? jd.employer!.user!.fullName}
                        </p>
                      </div>
                    ) : null}
                    {jd.employer?.industry ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">{t("labelIndustry")}</p>
                        <p className="mt-1 text-sm text-slate-900">{localizeIndustry(String(jd.employer.industry))}</p>
                      </div>
                    ) : null}
                    {jd.adVisibility !== "Anonymous" &&
                      !jd.employer?.companyAnonymous &&
                      jd.employer?.website ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">{t("labelWebsite")}</p>
                        <p className="mt-1 break-all text-sm text-[#2146f5]">
                          <a
                            href={normalizeWebsiteUrl(String(jd.employer.website))}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline"
                          >
                            {String(jd.employer.website)}
                          </a>
                        </p>
                      </div>
                    ) : null}
                    {jd.adVisibility !== "Anonymous" &&
                      !jd.employer?.companyAnonymous &&
                      jd.employer?.companySize ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">{t("labelCompanySize")}</p>
                        <p className="mt-1 text-sm text-slate-900">{String(jd.employer.companySize)}</p>
                      </div>
                    ) : null}
                  </div>
                  {jd.adVisibility !== "Anonymous" &&
                    !jd.employer?.companyAnonymous &&
                    jd.employer?.companyDescription ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelCompanyDescription")}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.employer.companyDescription)}</p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <h3 className="mb-3 text-base font-semibold text-slate-900">{t("sectionRequirements")}</h3>
                <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {jd.salesInteractionFormat ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelSalesFormat")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {formatSalesInteractionFormat(String(jd.salesInteractionFormat))}
                      </p>
                    </div>
                  ) : null}
                  {jd.employmentType ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelEmploymentType")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {translateCriterionValue(tm, "employmentType", String(jd.employmentType))}
                      </p>
                    </div>
                  ) : null}
                  {jd.employmentScope ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelEmploymentScope")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {translateCriterionValue(tm, "employmentScope", String(jd.employmentScope))}
                      </p>
                    </div>
                  ) : null}
                  {jd.jobRegion ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelJobRegion")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {translateCriterionList(tm, "jobRegion", String(jd.jobRegion))}
                      </p>
                    </div>
                  ) : null}
                  {jd.languagesRequired ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelLanguages")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {translateCriterionList(tm, "language", String(jd.languagesRequired))}
                      </p>
                    </div>
                  ) : null}
                  {jd.leadOrigin ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelLeadOrigin")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {translateCriterionList(tm, "leadOrigin", String(jd.leadOrigin))}
                      </p>
                    </div>
                  ) : null}
                  {jd.requiredExperience ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelRequiredExperience")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {translateCriterionValue(tm, "requiredExperience", String(jd.requiredExperience))}
                      </p>
                    </div>
                  ) : null}
                  {jd.customerTypes ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelCustomerTypes")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {translateCriterionList(tm, "customerType", String(jd.customerTypes))}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <h3 className="mb-3 text-base font-semibold text-slate-900">{t("sectionCompensation")}</h3>
                <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{t("labelBaseSalary")}</p>
                    <p className="mt-1 text-sm text-slate-900">
                      {jd.baseSalary != null
                        ? `${Number(jd.baseSalary).toLocaleString()} ${t("currencyIls")}`
                        : t("salaryConfidential")}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">{t("labelAvgTotalComp")}</p>
                    <p className="mt-1 text-sm text-slate-900">
                      {jd.averageTotalCompensation != null
                        ? `${Number(jd.averageTotalCompensation).toLocaleString()} ${t("currencyIls")}`
                        : t("salaryConfidential")}
                    </p>
                  </div>
                  {jd.maximumTotalCompensation != null ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelMaxTotalComp")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {Number(jd.maximumTotalCompensation).toLocaleString()} {t("currencyIls")}
                      </p>
                    </div>
                  ) : null}
                  {jd.totalSalary != null ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">{t("labelTotalSalary")}</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {Number(jd.totalSalary).toLocaleString()} {t("currencyIls")}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              {jd.productsServicesSold || jd.trainingProgramAvailable || jd.salesRepBenefitsPerks ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <h3 className="mb-3 text-base font-semibold text-slate-900">{t("sectionAdditional")}</h3>
                  <div className="space-y-3">
                    {/* Products + training are short — keep them side by
                        side; benefits (free text) stays full-width. */}
                    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                      {jd.productsServicesSold ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">{t("labelProductsServices")}</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.productsServicesSold)}</p>
                        </div>
                      ) : null}
                      {jd.trainingProgramAvailable ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">{t("labelTrainingProgram")}</p>
                          <p className="mt-1 text-sm text-slate-700">{localizeTraining(String(jd.trainingProgramAvailable))}</p>
                          {jd.trainingProgramDuration ? (
                            <p className="mt-1 text-sm text-slate-700">
                              {t("labelTrainingDuration")}: {String(jd.trainingProgramDuration)}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    {jd.salesRepBenefitsPerks ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">{t("labelBenefits")}</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.salesRepBenefitsPerks)}</p>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ) : fetchFailed ? (
            <div className="py-12 text-center text-sm text-slate-600" dir="rtl">
              {t("loadError")}
            </div>
          ) : null}
        </div>

        {jobId && !fetchFailed ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/60 px-6 py-4" dir="rtl">
            {/* justify-end in RTL = actions grouped on the LEFT, Apply
                (primary, last in DOM) leftmost. */}
            <button
              type="button"
              disabled={togglingNotRelevant}
              onClick={() => void toggleNotRelevant()}
              aria-pressed={notRelevant}
              className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${notRelevant
                ? "border-slate-400 bg-white text-slate-700 hover:bg-slate-50"
                : "border-amber-400 bg-white text-amber-700 hover:bg-amber-50"
                }`}
            >
              {togglingNotRelevant ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : notRelevant ? (
                <AddCircle className="h-4 w-4" />
              ) : (
                <MinusCirlce className="h-4 w-4" />
              )}
              {notRelevant ? t("markRelevant") : t("markNotRelevant")}
            </button>

            {/* Apply button — disabled when the candidate has already
                applied OR flagged the job as not relevant (per PRD
                6.2). */}
            <button
              type="button"
              disabled={applying || applied || notRelevant}
              onClick={() => {
                if (onApply && jobId) {
                  onApply(jobId);
                  return;
                }
                void apply();
              }}
              className={`inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${applied
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-[#2146f5] text-white hover:brightness-110"
                }`}
            >
              {applying ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : applied ? (
                <TickCircle className="h-4 w-4" aria-hidden />
              ) : (
                <Send2 className="h-4 w-4" aria-hidden />
              )}
              {applied ? t("applied") : t("apply")}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
