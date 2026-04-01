"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";

import {
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
} from "@/lib/matching-criteria";

function optionLabel(options: Array<{ value: string; label: string }>, value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

function formatSalesInteractionFormat(value: string | null | undefined) {
  const values = parseMultiSelect(value);
  if (!values.length) return "-";
  return values.map((item) => optionLabel(SALES_INTERACTION_FORMAT_OPTIONS, item)).join(", ");
}

type CandidateJobDetailsModalProps = {
  isOpen: boolean;
  jobId: string | null;
  onClose: () => void;
};

export default function CandidateJobDetailsModal({
  isOpen,
  jobId,
  onClose,
}: CandidateJobDetailsModalProps) {
  const [shouldRender, setShouldRender] = useState(false);
  const [visible, setVisible] = useState(false);
  const [jobDetails, setJobDetails] = useState<Record<string, unknown> | null>(null);
  const [loadingJobDetails, setLoadingJobDetails] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);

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
              toast.error("You no longer have access to this job.");
            } else {
              toast.error(payload.error ?? "Failed to load job details.");
            }
          }
          return;
        }

        if (!cancelled) {
          setJobDetails(payload.job);
        }
      } catch {
        if (!cancelled) {
          setFetchFailed(true);
          toast.error("Unexpected network error while loading job details.");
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
  }, [isOpen, jobId]);

  const handleClose = () => {
    onClose();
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
      user?: { fullName?: string };
    };
  } | null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        className={`absolute inset-0 cursor-default bg-[#0b102c]/55 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}
        type="button"
        onClick={handleClose}
        aria-label="Close modal"
      />
      <div
        className={`relative z-10 flex h-full max-h-[90vh] w-full max-w-4xl flex-col rounded-[32px] bg-white text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)] overflow-hidden transition-all duration-300 ${visible
          ? "translate-y-0 scale-100 opacity-100"
          : "translate-y-4 scale-95 opacity-0"
          }`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-6 flex-shrink-0" dir="rtl">
          <div className="flex flex-1 items-start gap-4">
            <div className="flex-1 text-right">
              <h2 className="text-xl font-semibold">Job Details</h2>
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
            aria-label="Close"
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
            <div className="space-y-6" dir="rtl">
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="mb-4 text-base font-semibold text-slate-900">Job Information</h3>
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Title</p>
                    <p className="mt-1 text-sm text-slate-900">{jd.title}</p>
                  </div>
                  {jd.description ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Description</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.description)}</p>
                    </div>
                  ) : null}
                  {jd.keyResponsibilities ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Key Responsibilities</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.keyResponsibilities)}</p>
                    </div>
                  ) : null}
                  {jd.minimumRequirements ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Minimum Requirements</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.minimumRequirements)}</p>
                    </div>
                  ) : null}
                  {jd.workLocation ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Location</p>
                      <p className="mt-1 text-sm text-slate-900">{String(jd.workLocation)}</p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="mb-4 text-base font-semibold text-slate-900">Company Information</h3>
                <div className="space-y-4">
                  {!loadingJobDetails &&
                    jd &&
                    jd.adVisibility !== "Anonymous" &&
                    !jd.employer?.companyAnonymous &&
                    jd.employer?.logoUrl ? (
                    <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl border-2 border-slate-200">
                      <img
                        src={String(jd.employer.logoUrl)}
                        alt={jd.employer.companyName || "Company logo"}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    </div>
                  ) : null}
                  {jd.adVisibility !== "Anonymous" &&
                    !jd.employer?.companyAnonymous &&
                    (jd.employer?.companyName || jd.employer?.user?.fullName) ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Company</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {jd.employer!.companyName ?? jd.employer!.user!.fullName}
                      </p>
                    </div>
                  ) : null}
                  {jd.employer?.industry ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Industry/Sector</p>
                      <p className="mt-1 text-sm text-slate-900">{String(jd.employer.industry)}</p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="mb-4 text-base font-semibold text-slate-900">Job Requirements</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {jd.salesInteractionFormat ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Sales Interaction Format</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {formatSalesInteractionFormat(String(jd.salesInteractionFormat))}
                      </p>
                    </div>
                  ) : null}
                  {jd.employmentType ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Employment Type</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {optionLabel(EMPLOYMENT_TYPE_OPTIONS, String(jd.employmentType))}
                      </p>
                    </div>
                  ) : null}
                  {jd.employmentScope ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Employment Scope</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {optionLabel(EMPLOYMENT_SCOPE_OPTIONS, String(jd.employmentScope))}
                      </p>
                    </div>
                  ) : null}
                  {jd.jobRegion ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Job Region</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {parseMultiSelect(String(jd.jobRegion))
                          .map((item) => optionLabel(JOB_REGION_OPTIONS, item))
                          .join(", ")}
                      </p>
                    </div>
                  ) : null}
                  {jd.languagesRequired ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Languages Required</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {parseMultiSelect(String(jd.languagesRequired))
                          .map((item) => optionLabel(LANGUAGE_OPTIONS, item))
                          .join(", ")}
                      </p>
                    </div>
                  ) : null}
                  {jd.leadOrigin ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Lead Origin</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {parseMultiSelect(String(jd.leadOrigin))
                          .map((item) => optionLabel(LEAD_ORIGIN_OPTIONS, item))
                          .join(", ")}
                      </p>
                    </div>
                  ) : null}
                  {jd.requiredExperience ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Required Experience</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {optionLabel(REQUIRED_EXPERIENCE_OPTIONS, String(jd.requiredExperience))}
                      </p>
                    </div>
                  ) : null}
                  {jd.customerTypes ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Customer Types</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {parseMultiSelect(String(jd.customerTypes))
                          .map((item) => optionLabel(CUSTOMER_TYPE_OPTIONS, item))
                          .join(", ")}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="mb-4 text-base font-semibold text-slate-900">Compensation</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {jd.baseSalary != null ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Base Salary (Monthly)</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {Number(jd.baseSalary).toLocaleString()} ILS
                      </p>
                    </div>
                  ) : null}
                  {jd.averageTotalCompensation != null ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Average Total Compensation (Monthly)</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {Number(jd.averageTotalCompensation).toLocaleString()} ILS
                      </p>
                    </div>
                  ) : null}
                  {jd.maximumTotalCompensation != null ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Maximum Total Compensation (Monthly)</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {Number(jd.maximumTotalCompensation).toLocaleString()} ILS
                      </p>
                    </div>
                  ) : null}
                  {jd.totalSalary != null ? (
                    <div>
                      <p className="text-xs font-medium text-slate-500">Total Salary (Monthly)</p>
                      <p className="mt-1 text-sm text-slate-900">
                        {Number(jd.totalSalary).toLocaleString()} ILS
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              {jd.productsServicesSold || jd.trainingProgramAvailable || jd.salesRepBenefitsPerks ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="mb-4 text-base font-semibold text-slate-900">Additional Information</h3>
                  <div className="space-y-4">
                    {jd.productsServicesSold ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">Products/Services Sold</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.productsServicesSold)}</p>
                      </div>
                    ) : null}
                    {jd.trainingProgramAvailable ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">Training Program</p>
                        <p className="mt-1 text-sm text-slate-700">{String(jd.trainingProgramAvailable)}</p>
                        {jd.trainingProgramDuration ? (
                          <p className="mt-1 text-xs text-slate-600">Duration: {String(jd.trainingProgramDuration)}</p>
                        ) : null}
                      </div>
                    ) : null}
                    {jd.salesRepBenefitsPerks ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500">Benefits & Perks</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{String(jd.salesRepBenefitsPerks)}</p>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ) : fetchFailed ? (
            <div className="py-12 text-center text-sm text-slate-600" dir="rtl">
              Could not load job details.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
