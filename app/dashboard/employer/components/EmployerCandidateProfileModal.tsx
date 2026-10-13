"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Activity, AddCircle, ArrowDown2, ArrowRight2, Award, ClipboardTick, DocumentText, ExportCircle, Flash, Heart, Message, MinusCirlce, Send2, ShieldTick, Sms, UserRemove } from "@/lib/iconsax";
import { BrainCircuit, Handshake, Loader2, Megaphone, Undo2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { EmploymentHistoryTableHead, EmploymentHistoryTableRow } from "@/app/components/EmploymentHistoryTable";
import HelpHint from "@/app/components/HelpHint";
import { isPrivacyMaskString } from "@/lib/employer-candidate-privacy";
import ConfirmDialog from "@/app/dashboard/components/ConfirmDialog";
import { formatPhoneForDisplay } from "@/lib/phone";
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { EmploymentHistoryDisplayEntry } from "@/lib/employment-history-display";
import { parseMultiSelect } from "@/lib/matching-criteria";
import { translateCriterionList, translateCriterionValue } from "@/lib/matching-criteria-labels";
import {
  PROFESSIONAL_SALES_MODEL_KEYS,
  PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
} from "@/lib/static-professional-sales-assessment";
import { getIsraeliCityDisplayLabel } from "@/lib/israeli-cities";
import { useHistoryBackToClose } from "@/lib/use-history-back-to-close";
import EmployerRejectCandidateModal from "./EmployerRejectCandidateModal";

/** Inline WhatsApp mark — avoids shipping another icon file. */
function WhatsAppGlyph(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.272-.099-.47-.148-.669.15-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.496.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.58-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.077 4.487.71.306 1.263.489 1.694.626.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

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
      return <ShieldTick className="h-3.5 w-3.5" aria-hidden />;
    case "proactivityScore":
      return <Flash className="h-3.5 w-3.5" aria-hidden />;
    case "assertivenessScore":
      return <Handshake className="h-3.5 w-3.5" aria-hidden />;
    case "learningAgilityScore":
      return <BrainCircuit className="h-3.5 w-3.5" aria-hidden />;
    case "processDisciplineScore":
      return <ClipboardTick className="h-3.5 w-3.5" aria-hidden />;
    case "communicationScore":
      return <Message className="h-3.5 w-3.5" aria-hidden />;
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
  const introVideoUrl = candidate.introVideoUrl as string | null | undefined;
  const salesCallRecordingUrl = candidate.salesCallRecordingUrl as string | null | undefined;
  const about = candidate.about as string | null | undefined;
  const achievements = candidate.achievements as string | null | undefined;
  const applicationNoteRaw = candidate.applicationNote as string | null | undefined;
  const applicationNote =
    typeof applicationNoteRaw === "string" && applicationNoteRaw.trim().length > 0
      ? applicationNoteRaw
      : null;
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
  const nationalAverages = candidate.assessmentNationalAverages as
    | Partial<Record<(typeof PROFESSIONAL_SALES_MODEL_KEYS)[number], number>>
    | null
    | undefined;
  const assessmentBreakdownItems = PROFESSIONAL_SALES_MODEL_KEYS
    .map((key) => ({
      key,
      value: assessment?.[key],
      average: nationalAverages?.[key],
    }))
    .filter((item): item is {
      key: (typeof PROFESSIONAL_SALES_MODEL_KEYS)[number];
      value: number;
      average: number | undefined;
    } => typeof item.value === "number");
  const blueBadgeEarned = assessmentAverage != null && assessmentAverage >= PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT;
  const [assessmentBreakdownOpen, setAssessmentBreakdownOpen] = useState(true);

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
                {isPrivacyMaskString(phone) ? phone : formatPhoneForDisplay(phone)}
              </p>
            </div>
          ) : null}
          {field(t("residenceCity"), getIsraeliCityDisplayLabel(residenceCity, locale))}
          {field(t("languages"), displayLanguages(languages))}
        </div>
      </div>

      {applicationNote ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-900">
            {t("applicationNoteTitle")}
          </h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-amber-900">
            {applicationNote}
          </p>
        </div>
      ) : null}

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
                      {tAssessment("instructionEmployer")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAssessmentBreakdownOpen((open) => !open)}
                    aria-expanded={assessmentBreakdownOpen}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <span>
                      {assessmentBreakdownOpen
                        ? tAssessment("collapseSection")
                        : tAssessment("expandSection")}
                    </span>
                    <ArrowDown2
                      className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${assessmentBreakdownOpen ? "rotate-180" : ""}`}
                      aria-hidden
                    />
                  </button>
                  {assessmentBreakdownOpen && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="flex items-center gap-1.5">
                          <span className="inline-block h-2.5 w-4 rounded-full bg-emerald-500" aria-hidden />
                          {tAssessment("candidateSeriesLabel")}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="inline-block h-2.5 w-4 rounded-full bg-[#2146f5]" aria-hidden />
                          {tAssessment("cleverStatsSeriesLabel")}
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {assessmentBreakdownItems.map((item) => (
                          <div
                            key={item.key}
                            className="rounded-lg border border-slate-200 bg-white p-3"
                          >
                            <div className="mb-2 flex items-center gap-2">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#2146f5]/10 text-[#2146f5]">
                                {getAssessmentSkillIcon(item.key)}
                              </span>
                              <p className="text-sm font-medium text-slate-700">
                                {tAssessment(`dimensions.${item.key}`)}
                              </p>
                            </div>
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2">
                                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-emerald-500"
                                    style={{ width: `${Math.max(0, Math.min(100, item.value))}%` }}
                                  />
                                </div>
                                <span className="w-10 text-end text-xs font-semibold text-slate-700 tabular-nums">
                                  {item.value}%
                                </span>
                              </div>
                              {typeof item.average === "number" && (
                                <div className="flex items-center gap-2">
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#2146f5]" aria-hidden />
                                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className="h-full rounded-full bg-[#2146f5]"
                                      style={{ width: `${Math.max(0, Math.min(100, item.average))}%` }}
                                    />
                                  </div>
                                  <span className="w-10 text-end text-xs font-semibold text-slate-500 tabular-nums">
                                    {item.average}%
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t("assessmentUnavailable")}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {introVideoUrl && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("introVideo")}</h3>
          <video
            controls
            preload="metadata"
            playsInline
            src={introVideoUrl}
            className="w-full rounded-lg bg-black"
            controlsList="nodownload noremoteplayback noplaybackrate"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>
      )}

      {salesCallRecordingUrl && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("salesCallRecording")}</h3>
          <audio
            controls
            preload="metadata"
            src={salesCallRecordingUrl}
            className="w-full"
            controlsList="nodownload noremoteplayback noplaybackrate"
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>
      )}

      {(resumeUrl || coverLetterUrl || otherFileUrl) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <span>{t("attachments")}</span>
            <HelpHint hint={t("attachmentsTooltip")} />
          </h3>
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
                  className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 hover:border-[#2146f5]/40"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-slate-700">
                    <DocumentText className="h-4 w-4 shrink-0 text-[#2146f5]" />
                    <span className="min-w-0 flex-1 truncate">
                      {item.label}
                      {fileNameFromUrl(item.url) ? ` - ${fileNameFromUrl(item.url)}` : ""}
                    </span>
                  </span>
                  <ExportCircle className="h-4 w-4 shrink-0 text-slate-500" />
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
  /**
   * `"modal"` (default) — centered dialog. `"drawer"` — slides in
   * from the visual left, full-height, with a back arrow instead of
   * an X. Used when the profile is opened on top of another drawer
   * so the user has a clear way back to the previous list.
   */
  variant?: "modal" | "drawer";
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
  variant = "modal",
}: EmployerCandidateProfileModalProps) {
  const t = useTranslations("employerCandidateProfileModal");
  // Make device Back (Android) close the modal instead of unwinding
  // the underlying page navigation.
  const { requestClose } = useHistoryBackToClose(open, onClose);
  const [profileModalData, setProfileModalData] = useState<Record<string, unknown> | null>(null);
  const [profileModalLoading, setProfileModalLoading] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [cancelRejectSubmitting, setCancelRejectSubmitting] = useState(false);
  const [profileRefreshToken, setProfileRefreshToken] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteNote, setInviteNote] = useState("");
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [invited, setInvited] = useState(false);
  const [notRelevantSubmitting, setNotRelevantSubmitting] = useState(false);
  const [notRelevant, setNotRelevant] = useState(false);
  const [confirmContact, setConfirmContact] = useState<"whatsapp" | "email" | null>(null);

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
  const rejectedJobIds = (profileModalData?.rejectedJobIds as string[] | undefined) ?? [];
  const rejectedForContextJob = Boolean(jobId && rejectedJobIds.includes(jobId));
  const applicationForContext = profileModalData?.applicationForContext;
  const hasApplied = Boolean(applicationForContext);
  const modalHeading = title ?? t("modalTitle");

  // Contact-action targets — computed once per payload change. The raw
  // phone/email fields are masked with asterisks when the employer isn't
  // authorized to contact (pre-application, no paid DB access). We hide
  // the buttons in those cases.
  const whatsappUrl = useMemo(() => {
    const candidatePhone = profileModalData?.phone as string | null | undefined;
    if (!candidatePhone || isPrivacyMaskString(candidatePhone)) return null;
    const candidateFullName = profileModalData?.fullName as string | undefined;
    const applicationCtx = profileModalData?.applicationForContext as
      | { jobId?: string | null; jobTitle?: string | null }
      | null
      | undefined;
    const linkedJobId = applicationCtx?.jobId ?? jobId ?? null;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const linkedJobUrl = linkedJobId
      ? `${origin}/dashboard/candidate/jobs?openJob=${encodeURIComponent(linkedJobId)}`
      : null;
    return buildWhatsAppUrl(
      candidatePhone,
      buildWhatsAppMessage({
        kind: profileModalData?.applicationForContext
          ? "postApplication"
          : "databaseOutreach",
        candidateFirstName: candidateFullName
          ? candidateFullName.split(/\s+/)[0]
          : null,
        jobTitle: applicationCtx?.jobTitle ?? jobTitle ?? null,
        jobUrl: linkedJobUrl,
      }),
    );
  }, [profileModalData, jobTitle, jobId]);

  const candidateContactEmail = useMemo(() => {
    const raw = profileModalData?.email as string | null | undefined;
    if (!raw || isPrivacyMaskString(raw)) return null;
    return raw;
  }, [profileModalData]);

  // Hydrate invite/not-relevant state from the fetched candidate payload so
  // the button shows the right label on first render instead of flicking.
  useEffect(() => {
    setInvited(Boolean(profileModalData?.invitedForJob));
    setNotRelevant(Boolean(profileModalData?.notRelevantForJob));
  }, [profileModalData]);

  const submitInvite = useCallback(async () => {
    if (!candidateId || !jobId || inviteSubmitting) return;
    setInviteSubmitting(true);
    try {
      const response = await fetch("/api/employer/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId,
          candidateId,
          note: inviteNote.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; invite?: { id: string } }
        | null;
      if (response.status === 401) {
        window.location.href = "/";
        return;
      }
      if (!response.ok) {
        toast.error(payload?.error ?? t("toastInviteFailed"));
        return;
      }
      toast.success(t("toastInviteSent"));
      setInvited(true);
      setInviteOpen(false);
      setInviteNote("");
    } catch {
      toast.error(t("toastInviteFailed"));
    } finally {
      setInviteSubmitting(false);
    }
  }, [candidateId, jobId, inviteNote, inviteSubmitting, t]);

  const toggleNotRelevant = useCallback(async () => {
    if (!candidateId || !jobId || notRelevantSubmitting) return;
    setNotRelevantSubmitting(true);
    const desired = !notRelevant;
    try {
      const response = await fetch("/api/employer/candidates/not-relevant", {
        method: desired ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, candidateId }),
      });
      if (response.status === 401) {
        window.location.href = "/";
        return;
      }
      if (!response.ok) {
        toast.error(t("toastNotRelevantFailed"));
        return;
      }
      setNotRelevant(desired);
      onRejectionRecorded?.();
    } catch {
      toast.error(t("toastNotRelevantFailed"));
    } finally {
      setNotRelevantSubmitting(false);
    }
  }, [candidateId, jobId, notRelevant, notRelevantSubmitting, onRejectionRecorded, t]);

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

  const isDrawer = variant === "drawer";
  const overlayClass = isDrawer
    ? `fixed inset-0 ${overlayZClass} bg-slate-900/50`
    : `fixed inset-0 ${overlayZClass} flex items-stretch justify-center bg-slate-900/50 sm:items-center sm:p-4`;
  const panelClass = isDrawer
    ? "fixed inset-y-0 left-0 flex h-full w-full flex-col border-r border-slate-200 bg-white shadow-xl sm:max-w-lg"
    : "flex h-full w-full flex-col bg-white shadow-xl sm:h-auto sm:max-h-[90vh] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-slate-200";

  return (
    <div
      className={overlayClass}
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="employer-candidate-profile-modal-title"
    >
      <div
        className={panelClass}
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 flex-shrink-0 gap-2">
          <div className="flex items-center gap-2">
            {isDrawer ? (
              <button
                type="button"
                onClick={requestClose}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label={t("closeAria")}
              >
                {/* RTL "back" — pointer should face the visual right (where the
                    user reads from / where the previous list was). */}
                <ArrowRight2 className="h-5 w-5" aria-hidden />
              </button>
            ) : null}
            <h2 id="employer-candidate-profile-modal-title" className="text-lg font-semibold text-slate-900 truncate">
              {modalHeading}
            </h2>
            {jobId && rejectedForContextJob ? (
              <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                {t("rejectedBadge")}
              </span>
            ) : null}
          </div>
          {isDrawer ? null : (
            <button
              type="button"
              onClick={requestClose}
              className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label={t("closeAria")}
            >
              <X className="h-5 w-5" />
            </button>
          )}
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
                  {jobId && !hasApplied ? (
                    invited ? (
                      <span
                        className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-500 cursor-not-allowed"
                        title={t("inviteSentTitle")}
                      >
                        <Sms className="h-4 w-4" />
                        {t("inviteSent")}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={inviteSubmitting}
                        onClick={() => setInviteOpen(true)}
                        className="inline-flex items-center gap-2 rounded-full bg-[#2146f5] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                        aria-label={t("inviteToApplyAria")}
                        title={t("inviteToApplyTitle")}
                      >
                        <UserPlus className="h-4 w-4" />
                        {t("inviteToApply")}
                      </button>
                    )
                  ) : null}
                  {/* Not Relevant toggle: available in any job context, even
                      for candidates who already applied. Reversible. */}
                  {jobId ? (
                    <button
                      type="button"
                      disabled={notRelevantSubmitting}
                      onClick={() => void toggleNotRelevant()}
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${notRelevant
                        ? "border-slate-400 bg-white text-slate-700 hover:bg-slate-50"
                        : "border-amber-400 bg-white text-amber-700 hover:bg-amber-50"
                      }`}
                      aria-pressed={notRelevant}
                      title={notRelevant ? t("markRelevantTitle") : t("markNotRelevantTitle")}
                    >
                      {notRelevantSubmitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : notRelevant ? (
                        <AddCircle className="h-4 w-4" />
                      ) : (
                        <MinusCirlce className="h-4 w-4" />
                      )}
                      {notRelevant ? t("markRelevant") : t("markNotRelevant")}
                    </button>
                  ) : null}

                  {/* WhatsApp — gated by confirmation dialog. The URL is
                      computed once per payload in `whatsappUrl`; rendering
                      the button is equivalent to `whatsappUrl != null`. */}
                  {whatsappUrl ? (
                    <button
                      type="button"
                      onClick={() => setConfirmContact("whatsapp")}
                      className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
                    >
                      <WhatsAppGlyph className="h-4 w-4" aria-hidden />
                      {t("whatsapp")}
                    </button>
                  ) : null}

                  {/* Email — also behind a confirmation dialog. Opens the
                      OS mail client via `mailto:` on confirm. */}
                  {candidateContactEmail ? (
                    <button
                      type="button"
                      onClick={() => setConfirmContact("email")}
                      className="inline-flex items-center gap-2 rounded-full border border-[#2146f5]/30 bg-[#2146f5]/5 px-4 py-2 text-xs font-semibold text-[#2146f5] shadow-sm transition hover:bg-[#2146f5]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer"
                    >
                      <Sms className="h-4 w-4" />
                      {t("sendEmail")}
                    </button>
                  ) : null}
                  {/* {jobId && rejectedForContextJob ? (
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
                      <UserRemove className="h-4 w-4" />
                      {t("rejectCandidate")}
                    </button>
                  )} */}
                </>
              }
            />
          ) : (
            <p className="text-sm text-slate-500 py-6">{t("loadError")}</p>
          )}
        </div>
      </div>

      <EmployerRejectCandidateModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        candidateName={candidateName}
        jobIdProp={jobId}
        jobTitleHint={jobTitle}
        onSubmit={submitRejection}
        submitting={rejectSubmitting}
      />

      {inviteOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!inviteSubmitting) setInviteOpen(false);
          }}
        >
          <div
            className="w-full max-w-[480px] rounded-2xl bg-white p-6 shadow-xl"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {t("inviteModalTitle")}
              </h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                disabled={inviteSubmitting}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label={t("closeAria")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {t("inviteModalSubtitle", { name: candidateName })}
            </p>
            <label className="mt-4 block text-right text-sm font-medium text-slate-700">
              {t("inviteNoteLabel")}
              <textarea
                value={inviteNote}
                onChange={(event) => setInviteNote(event.target.value)}
                maxLength={1000}
                rows={4}
                placeholder={t("inviteNotePlaceholder")}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              />
            </label>
            {/* justify-end in RTL = actions on the LEFT, send leftmost. */}
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                disabled={inviteSubmitting}
                className="h-10 rounded-full border border-slate-200 px-5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {t("inviteCancel")}
              </button>
              <button
                type="button"
                onClick={() => void submitInvite()}
                disabled={inviteSubmitting}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#2146f5] px-5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
              >
                {inviteSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Send2 className="h-4 w-4" />
                )}
                {t("inviteSendCta")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Confirm-before-open dialogs for outbound WhatsApp / email.
          Both route to the OS handler (`wa.me` in a new tab, `mailto:`
          launcher) after explicit confirmation, so a stray click can't
          accidentally reach the candidate. */}
      <ConfirmDialog
        open={confirmContact === "whatsapp"}
        title={t("confirmWhatsappTitle")}
        body={t("confirmWhatsappBody", { name: candidateName })}
        confirmLabel={t("confirmWhatsappCta")}
        cancelLabel={t("inviteCancel")}
        tone="success"
        onConfirm={() => {
          setConfirmContact(null);
          if (whatsappUrl) {
            window.open(whatsappUrl, "_blank", "noopener,noreferrer");
          }
        }}
        onCancel={() => setConfirmContact(null)}
      />
      <ConfirmDialog
        open={confirmContact === "email"}
        title={t("confirmEmailTitle")}
        body={t("confirmEmailBody", {
          name: candidateName,
          email: candidateContactEmail ?? "",
        })}
        confirmLabel={t("confirmEmailCta")}
        cancelLabel={t("inviteCancel")}
        onConfirm={() => {
          setConfirmContact(null);
          if (candidateContactEmail) {
            window.location.href = `mailto:${candidateContactEmail}`;
          }
        }}
        onCancel={() => setConfirmContact(null)}
      />
    </div>
  );
}
