"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Activity,
  Award,
  BrainCircuit,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Handshake,
  Heart,
  Loader2,
  Megaphone,
  MessageSquare,
  ShieldCheck,
  Undo2,
  UserX,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { EmploymentHistoryTableHead, EmploymentHistoryTableRow } from "@/app/components/EmploymentHistoryTable";
import { isPrivacyMaskString } from "@/lib/employer-candidate-privacy";
import type { EmploymentHistoryDisplayEntry } from "@/lib/employment-history-display";
import { parseMultiSelect } from "@/lib/matching-criteria";
import { translateCriterionList, translateCriterionValue } from "@/lib/matching-criteria-labels";
import {
  PROFESSIONAL_SALES_MODEL_KEYS,
  PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
} from "@/lib/static-professional-sales-assessment";
import { getIsraeliCityDisplayLabel } from "@/lib/israeli-cities";
import EmployerMessageComposerModal from "./EmployerMessageComposerModal";
import EmployerRejectCandidateModal from "./EmployerRejectCandidateModal";

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "U";
  return chunks[0].slice(0, 1).toUpperCase();
}

function ilsAmountDisplay(amount: number, numberLocale: string): ReactNode {
  return (
    <span
      className="inline-flex flex-row flex-nowrap items-baseline gap-1 tabular-nums"
      dir="ltr"
    >
      <span>₪</span>
      <span>{amount.toLocaleString(numberLocale)}</span>
    </span>
  );
}

function field(
  label: string,
  value: string | number | ReactNode | null | undefined,
  opts?: { preWrap?: boolean },
) {
  if (value == null || value === "") return null;
  const isPrimitive = typeof value === "string" || typeof value === "number";
  if (isPrimitive && String(value) === "") return null;
  const inner = isPrimitive ? String(value) : value;
  return (
    <div>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-sm text-slate-700 ${isPrimitive && opts?.preWrap ? "whitespace-pre-wrap" : ""}`}>
        {inner}
      </p>
    </div>
  );
}

function fileNameFromUrl(url: string | null | undefined) {
  if (!url) return "";
  try {
    const pathname = new URL(url).pathname;
    const raw = pathname.split("/").pop() ?? "";
    return decodeURIComponent(raw);
  } catch {
    return "";
  }
}

function getAssessmentSkillIcon(key: (typeof PROFESSIONAL_SALES_MODEL_KEYS)[number]) {
  switch (key) {
    case "empathyScore":
      return <Heart className="h-3.5 w-3.5" aria-hidden />;
    case "confidenceScore":
      return <Megaphone className="h-3.5 w-3.5" aria-hidden />;
    case "resilienceScore":
      return <Activity className="h-3.5 w-3.5" aria-hidden />;
    case "objectionHandlingScore":
      return <ShieldCheck className="h-3.5 w-3.5" aria-hidden />;
    case "proactivityScore":
      return <Zap className="h-3.5 w-3.5" aria-hidden />;
    case "assertivenessScore":
      return <Handshake className="h-3.5 w-3.5" aria-hidden />;
    case "learningAgilityScore":
      return <BrainCircuit className="h-3.5 w-3.5" aria-hidden />;
    case "processDisciplineScore":
      return <ClipboardCheck className="h-3.5 w-3.5" aria-hidden />;
    case "communicationScore":
      return <MessageSquare className="h-3.5 w-3.5" aria-hidden />;
    default:
      return <Award className="h-3.5 w-3.5" aria-hidden />;
  }
}

export function CandidateProfileModalContent({
  candidate,
  actions,
}: {
  candidate: Record<string, unknown>;
  actions?: React.ReactNode;
}) {
  const t = useTranslations("employerCandidateProfileModal");
  const tAssessment = useTranslations("assessmentBreakdown");
  const tm = useTranslations("matchingCriteria");
  const locale = useLocale();
  const numberLocale = locale === "he" ? "he-IL" : "en-US";

  const displaySalesFormats = (raw: string | null | undefined) =>
    translateCriterionList(tm, "salesFormat", raw) || raw || "";
  const displayJobRegions = (raw: string | null | undefined) =>
    translateCriterionList(tm, "jobRegion", raw) || raw || "";
  const displayEmploymentTypes = (raw: string | null | undefined) => {
    if (raw == null || raw === "") return "";
    const parts = parseMultiSelect(String(raw));
    if (parts.length <= 1) {
      return translateCriterionValue(tm, "employmentType", String(raw).trim()) || raw;
    }
    return translateCriterionList(tm, "employmentType", raw) || raw;
  };
  const displayEmploymentScopes = (raw: string | null | undefined) =>
    translateCriterionList(tm, "employmentScope", raw) || raw || "";
  const displayLanguages = (raw: string | null | undefined) =>
    translateCriterionList(tm, "language", raw) || raw || "";
  const displayLeadOrigins = (raw: string | null | undefined) =>
    translateCriterionList(tm, "leadOrigin", raw) || raw || "";
  const displayAvailability = (raw: string | null | undefined) =>
    translateCriterionValue(tm, "availability", String(raw ?? "").trim()) || raw || "";

  const fullName = candidate.fullName as string | undefined;
  const email = candidate.email as string | null | undefined;
  const phone = candidate.phone as string | null | undefined;
  const agentType = candidate.agentType as string | null | undefined;
  const jobRegion = candidate.jobRegion as string | null | undefined;
  const residenceCity = candidate.residenceCity as string | null | undefined;
  const employmentType = candidate.employmentType as string | null | undefined;
  const employmentScope = candidate.employmentScope as string | null | undefined;
  const languages = candidate.languages as string | null | undefined;
  const leadTypes = candidate.leadTypes as string | null | undefined;
  const availability = candidate.availability as string | null | undefined;
  const baseSalaryExpectation = candidate.baseSalaryExpectation as number | null | undefined;
  const totalSalaryExpectation = candidate.totalSalaryExpectation as number | null | undefined;
  const profilePictureUrl = candidate.profilePictureUrl as string | null | undefined;
  const educationInstitution = candidate.educationInstitution as string | null | undefined;
  const educationProgram = candidate.educationProgram as string | null | undefined;
  const educationStartYear = candidate.educationStartYear as number | null | undefined;
  const educationEndYear = candidate.educationEndYear as number | null | undefined;
  const employmentHistory = candidate.employmentHistory as EmploymentHistoryDisplayEntry[] | undefined;
  const professionalSalesBlueBadge = Boolean(candidate.professionalSalesBlueBadge);
  const resumeUrl = candidate.resumeUrl as string | null | undefined;
  const coverLetterUrl = candidate.coverLetterUrl as string | null | undefined;
  const otherFileUrl = candidate.otherFileUrl as string | null | undefined;
  const about = candidate.about as string | null | undefined;
  const achievements = candidate.achievements as string | null | undefined;
  const assessmentStatus = candidate.assessmentStatus as "NOT_STARTED" | "PASSED" | "FAILED" | null | undefined;
  const assessment = candidate.assessment as
    | {
      confidenceScore?: number | null;
      objectionHandlingScore?: number | null;
      proactivityScore?: number | null;
      resilienceScore?: number | null;
      communicationScore?: number | null;
      processDisciplineScore?: number | null;
      learningAgilityScore?: number | null;
      empathyScore?: number | null;
      assertivenessScore?: number | null;
    }
    | null
    | undefined;
  const assessmentScores = PROFESSIONAL_SALES_MODEL_KEYS
    .map((key) => assessment?.[key])
    .filter((value): value is number => typeof value === "number");
  const assessmentAverage =
    assessmentScores.length > 0
      ? Math.round(assessmentScores.reduce((sum, value) => sum + value, 0) / assessmentScores.length)
      : null;
  const assessmentBreakdownItems = PROFESSIONAL_SALES_MODEL_KEYS
    .map((key) => ({ key, value: assessment?.[key] }))
    .filter((item): item is { key: (typeof PROFESSIONAL_SALES_MODEL_KEYS)[number]; value: number } => typeof item.value === "number");
  const blueBadgeEarned = assessmentAverage != null && assessmentAverage >= PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {profilePictureUrl ? (
          <div className="relative h-16 w-16 shrink-0">
            <img
              src={profilePictureUrl}
              alt={fullName ?? t("photoAltFallback")}
              className="h-16 w-16 rounded-full object-cover border-2 border-slate-200"
            />
            {professionalSalesBlueBadge ? (
              <span
                className="absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#2146f5] to-[#4f7cff] shadow-md"
                title={t("badgeBlueTitle")}
              >
                <Award className="h-3 w-3 text-white" aria-hidden />
              </span>
            ) : null}
          </div>
        ) : (
          <div className="relative h-16 w-16 shrink-0">
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff] flex items-center justify-center text-xl font-semibold text-slate-600">
              {fullName ? getInitials(fullName) : "?"}
            </div>
            {professionalSalesBlueBadge ? (
              <span
                className="absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#2146f5] to-[#4f7cff] shadow-md"
                title={t("badgeBlueTitle")}
              >
                <Award className="h-3 w-3 text-white" aria-hidden />
              </span>
            ) : null}
          </div>
        )}
        <div className="flex-1 min-w-0">{field(t("name"), fullName)}</div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("contact")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {field(t("email"), email)}
          {phone ? (
            <div>
              <p className="text-sm font-medium text-slate-500">{t("phone")}</p>
              <p
                className={`mt-1 text-sm ${isPrivacyMaskString(phone) ? "text-slate-600" : "text-slate-700"}`}
              >
                {phone}
              </p>
            </div>
          ) : null}
          {field(t("residenceCity"), getIsraeliCityDisplayLabel(residenceCity, locale))}
          {field(t("languages"), displayLanguages(languages))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("profile")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {field(t("agentType"), displaySalesFormats(agentType))}
          {field(t("jobRegion"), displayJobRegions(jobRegion))}
          {field(t("employmentType"), displayEmploymentTypes(employmentType))}
          {field(t("employmentScope"), displayEmploymentScopes(employmentScope))}
          {field(t("leadTypes"), displayLeadOrigins(leadTypes))}
          {field(t("availability"), displayAvailability(availability))}
        </div>
      </div>

      {(baseSalaryExpectation != null || totalSalaryExpectation != null) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("salarySectionTitle")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {baseSalaryExpectation != null
              ? field(t("baseSalaryExpectation"), ilsAmountDisplay(baseSalaryExpectation, numberLocale))
              : null}
            {totalSalaryExpectation != null
              ? field(t("totalSalaryExpectation"), ilsAmountDisplay(totalSalaryExpectation, numberLocale))
              : null}
          </div>
        </div>
      )}

      {(educationInstitution || educationProgram) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("education")}</h3>
          <div className="space-y-3">
            {field(t("institution"), educationInstitution)}
            {field(t("program"), educationProgram)}
            {(educationStartYear != null || educationEndYear != null) && (
              <div>
                <p className="text-sm font-medium text-slate-500">{t("years")}</p>
                <p className="mt-1 text-sm text-slate-700">
                  {educationStartYear ?? t("yearUnknown")} – {educationEndYear ?? t("present")}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {employmentHistory && employmentHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("employmentHistory")}</h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white" dir="rtl">
            <table
              dir="rtl"
              className="w-max min-w-full border-separate border-spacing-0 text-sm"
            >
              <EmploymentHistoryTableHead />
              <tbody>
                {employmentHistory.map((entry, i) => (
                  <EmploymentHistoryTableRow
                    key={entry.id ?? `entry-${i}`}
                    entry={entry}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(about || achievements || resumeUrl || coverLetterUrl || otherFileUrl || assessmentAverage != null) && (
        <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50/60 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("professionalProfile")}</h3>
          <div className="space-y-4">
            {(about || achievements) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {field(t("about"), about, { preWrap: true })}
                {field(t("achievements"), achievements, { preWrap: true })}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-500">{t("assessment")}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${assessmentAverage == null
                    ? "bg-slate-100 text-slate-600"
                    : blueBadgeEarned
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-800"
                    }`}
                >
                  {assessmentAverage == null
                    ? t("assessmentNotStarted")
                    : blueBadgeEarned
                      ? t("assessmentBlueBadgeEarned")
                      : t("assessmentCompleted")}
                </span>
              </div>
              {assessmentAverage != null ? (
                <div className="space-y-3">
                  <div
                    className={`rounded-xl border px-3 py-2 ${blueBadgeEarned
                      ? "border-emerald-200 bg-emerald-50"
                      : "border-amber-200 bg-amber-50"
                      }`}
                  >
                    <p className="text-xs font-semibold text-slate-700">
                      {tAssessment("overallResultTitle")}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {blueBadgeEarned
                        ? tAssessment("resultLineBadgeEarned", {
                          avg: assessmentAverage,
                          threshold: PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
                        })
                        : tAssessment("resultLineBadgeNotEarned", {
                          avg: assessmentAverage,
                          threshold: PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
                        })}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {tAssessment("instruction", { percent: PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT })}
                    </p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {assessmentBreakdownItems.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#2146f5]/10 text-[#2146f5]">
                            {getAssessmentSkillIcon(item.key)}
                          </span>
                          <p className="text-sm font-medium text-slate-700">
                            {tAssessment(`dimensions.${item.key}`)}
                          </p>
                        </div>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-sm font-semibold text-slate-800">
                          {item.value}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t("assessmentUnavailable")}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {(resumeUrl || coverLetterUrl || otherFileUrl) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("attachments")}</h3>
          <div className="grid gap-2">
            {[
              { key: "resume", label: t("resume"), url: resumeUrl },
              { key: "cover", label: t("coverLetter"), url: coverLetterUrl },
              { key: "other", label: t("otherFile"), url: otherFileUrl },
            ]
              .filter((item) => Boolean(item.url))
              .map((item) => (
                <a
                  key={item.key}
                  href={item.url as string}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 hover:border-[#2146f5]/40"
                >
                  <span className="flex min-w-0 items-center gap-2 text-sm text-slate-700">
                    <FileText className="h-4 w-4 shrink-0 text-[#2146f5]" />
                    <span className="truncate">
                      {item.label}
                      {fileNameFromUrl(item.url) ? ` - ${fileNameFromUrl(item.url)}` : ""}
                    </span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0 text-slate-500" />
                </a>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

export type EmployerCandidateProfileModalProps = {
  open: boolean;
  onClose: () => void;
  candidateId: string | null;
  title?: string;
  overlayZClass?: string;
  jobId?: string | null;
  jobTitle?: string | null;
  onRejectionRecorded?: () => void;
};

export function EmployerCandidateProfileModal({
  open,
  onClose,
  candidateId,
  title,
  overlayZClass = "z-50",
  jobId = null,
  jobTitle = null,
  onRejectionRecorded,
}: EmployerCandidateProfileModalProps) {
  const t = useTranslations("employerCandidateProfileModal");
  const [profileModalData, setProfileModalData] = useState<Record<string, unknown> | null>(null);
  const [profileModalLoading, setProfileModalLoading] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [cancelRejectSubmitting, setCancelRejectSubmitting] = useState(false);
  const [profileRefreshToken, setProfileRefreshToken] = useState(0);

  useEffect(() => {
    if (!open || !candidateId) {
      setProfileModalData(null);
      return;
    }
    let active = true;
    setProfileModalLoading(true);
    const qs =
      jobId != null && jobId !== ""
        ? `?jobId=${encodeURIComponent(jobId)}`
        : "";
    fetch(`/api/employer/candidates/${candidateId}${qs}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: { error?: string; candidate?: Record<string, unknown> }) => {
        if (!active) return;
        setProfileModalLoading(false);
        setProfileModalData(payload.candidate ?? null);
      })
      .catch(() => {
        if (active) setProfileModalLoading(false);
        setProfileModalData(null);
      });
    return () => {
      active = false;
    };
  }, [open, candidateId, jobId, profileRefreshToken]);

  const candidateName =
    (profileModalData?.fullName as string | undefined) ??
    (profileModalData?.lastName as string | undefined) ??
    t("candidateFallback");
  const hasConversation = Boolean(profileModalData?.hasConversation);
  const rejectedJobIds = (profileModalData?.rejectedJobIds as string[] | undefined) ?? [];
  const rejectedForContextJob = Boolean(jobId && rejectedJobIds.includes(jobId));
  const modalHeading = title ?? t("modalTitle");

  const sendMessage = useCallback(
    async (message: string) => {
      if (!candidateId || messaging) return;
      setMessaging(true);
      try {
        const response = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            candidateId,
            jobId: null,
            initialMessage: message,
          }),
        });
        const payload = (await response.json()) as { error?: string; conversation?: { id: string } };
        if (response.status === 401) {
          window.location.href = "/";
          return;
        }
        if (!response.ok || !payload.conversation?.id) {
          toast.error(payload.error ?? t("toastSendFailed"));
          return;
        }
        setComposerOpen(false);
        setProfileRefreshToken((tok) => tok + 1);
        toast.success(t("toastMessageSentToCandidate", { candidateName }));
      } catch {
        toast.error(t("toastNetworkError"));
      } finally {
        setMessaging(false);
      }
    },
    [candidateId, messaging, t, candidateName],
  );

  const submitRejection = useCallback(
    async ({ jobId: rejectJobId, reason }: { jobId: string; reason: string }) => {
      if (!candidateId || rejectSubmitting) return;
      setRejectSubmitting(true);
      try {
        const response = await fetch(`/api/employer/candidates/${candidateId}/reject`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: rejectJobId, reason }),
        });
        const payload = (await response.json()) as { error?: string };
        if (response.status === 401) {
          window.location.href = "/";
          return;
        }
        if (!response.ok) {
          toast.error(payload.error ?? t("toastRejectFailed"));
          return;
        }
        toast.success(t("toastRejected"));
        setRejectOpen(false);
        setProfileRefreshToken((tok) => tok + 1);
        onRejectionRecorded?.();
      } catch {
        toast.error(t("toastRejectUnexpected"));
      } finally {
        setRejectSubmitting(false);
      }
    },
    [candidateId, rejectSubmitting, onRejectionRecorded, t],
  );

  const submitCancelRejection = useCallback(async () => {
    if (!candidateId || !jobId || cancelRejectSubmitting || rejectSubmitting) return;
    setCancelRejectSubmitting(true);
    try {
      const qs = new URLSearchParams({ jobId });
      const response = await fetch(
        `/api/employer/candidates/${candidateId}/reject?${qs.toString()}`,
        { method: "DELETE" },
      );
      const payload = (await response.json()) as { error?: string };
      if (response.status === 401) {
        window.location.href = "/";
        return;
      }
      if (!response.ok) {
        toast.error(payload.error ?? t("toastCancelRejectFailed"));
        return;
      }
      toast.success(t("toastRejectionCancelled"));
      setProfileRefreshToken((tok) => tok + 1);
      onRejectionRecorded?.();
    } catch {
      toast.error(t("toastCancelRejectUnexpected"));
    } finally {
      setCancelRejectSubmitting(false);
    }
  }, [candidateId, jobId, cancelRejectSubmitting, rejectSubmitting, onRejectionRecorded, t]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${overlayZClass} flex items-center justify-center bg-slate-900/50 p-4`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="employer-candidate-profile-modal-title"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 flex-shrink-0 gap-2">
          <div className="flex items-center gap-2">
            <h2 id="employer-candidate-profile-modal-title" className="text-lg font-semibold text-slate-900 truncate">
              {modalHeading}
            </h2>
            {jobId && rejectedForContextJob ? (
              <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                {t("rejectedBadge")}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label={t("closeAria")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {profileModalLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="flex items-center justify-between gap-3">
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="flex items-center gap-2">
                  <div className="h-9 w-36 rounded-full bg-slate-200" />
                  <div className="h-9 w-32 rounded-full bg-slate-200" />
                </div>
              </div>
              <div className="h-4 w-full rounded bg-slate-200" />
              <div className="h-4 w-4/5 rounded bg-slate-200" />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="h-16 rounded-xl bg-slate-200" />
                <div className="h-16 rounded-xl bg-slate-200" />
              </div>
            </div>
          ) : profileModalData ? (
            <CandidateProfileModalContent
              candidate={profileModalData}
              actions={
                <>
                  <button
                    type="button"
                    disabled={messaging || !candidateId || hasConversation}
                    onClick={() => {
                      if (!candidateId || messaging || hasConversation) return;
                      setComposerOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                    aria-label={t("messageCandidateAria")}
                    title={hasConversation ? t("alreadyMessaged") : t("messageCandidate")}
                  >
                    <MessageSquare className="h-4 w-4" />
                    {t("messageCandidate")}
                  </button>
                  {jobId && rejectedForContextJob ? (
                    <button
                      type="button"
                      disabled={cancelRejectSubmitting || rejectSubmitting}
                      onClick={() => {
                        if (cancelRejectSubmitting || rejectSubmitting) return;
                        void submitCancelRejection();
                      }}
                      className="inline-flex items-center gap-2 rounded-full border border-rose-500 bg-white px-4 py-2 text-xs font-semibold text-rose-700 shadow-sm transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                      aria-label={t("cancelRejectionAria")}
                      title={t("removeRejectionTitle")}
                    >
                      {cancelRejectSubmitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <Undo2 className="h-4 w-4" />
                      )}
                      {t("cancelRejection")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={rejectSubmitting || cancelRejectSubmitting}
                      onClick={() => {
                        if (rejectSubmitting || cancelRejectSubmitting) return;
                        setRejectOpen(true);
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                      aria-label={t("rejectCandidateAria")}
                      title={t("rejectCandidateTitle")}
                    >
                      <UserX className="h-4 w-4" />
                      {t("rejectCandidate")}
                    </button>
                  )}
                </>
              }
            />
          ) : (
            <p className="text-sm text-slate-500 py-6">{t("loadError")}</p>
          )}
        </div>
      </div>

      <EmployerMessageComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        candidateName={candidateName}
        onSend={sendMessage}
      />

      <EmployerRejectCandidateModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        candidateName={candidateName}
        jobIdProp={jobId}
        jobTitleHint={jobTitle}
        onSubmit={submitRejection}
        submitting={rejectSubmitting}
      />
    </div>
  );
}
