"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowLeft, Award } from "@/lib/iconsax";
import {
  AVAILABILITY_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
} from "@/lib/matching-criteria";
import { isPrivacyMaskString } from "@/lib/employer-candidate-privacy";
import { getIsraeliCityDisplayLabel } from "@/lib/israeli-cities";
import { formatPhoneForDisplay } from "@/lib/phone";

type CandidateDetails = {
  id: string;
  fullName: string;
  firstName?: string | null;
  lastName?: string | null;
  email: string | null;
  phone: string | null;
  residenceCity: string | null;
  profilePictureUrl: string | null;
  agentType: string | null;
  employmentType: string | null;
  employmentScope: string | null;
  jobRegion: string | null;
  availability: string | null;
  leadTypes: string | null;
  languages: string | null;
  baseSalaryExpectation: number | null;
  totalSalaryExpectation: number | null;
  educationInstitution: string | null;
  educationProgram: string | null;
  educationStartYear: number | null;
  educationEndYear: number | null;
  certificationIssuer: string | null;
  certificationName: string | null;
  certificationStartYear: number | null;
  certificationEndYear: number | null;
  resumeUrl: string | null;
  coverLetterUrl: string | null;
  introVideoUrl: string | null;
  salesCallRecordingUrl: string | null;
  otherFileUrl: string | null;
  fitPercent: number;
  applicationNote: string | null;
  appliedFor: string | null;
  employmentHistory: Array<{
    roleTitle: string;
    companyName: string;
    startMonth: number;
    startYear: number;
    endMonth: number | null;
    endYear: number | null;
    isCurrent: boolean;
  }>;
  assessment: {
    confidenceScore: number | null;
    objectionHandlingScore: number | null;
    proactivityScore: number | null;
    resilienceScore: number | null;
  } | null;
  professionalSalesBlueBadge?: boolean;
};

export default function CandidatePublicProfilePage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const tm = useTranslations("matchingCriteria");
  const id = typeof params.id === "string" ? params.id : "";
  const jobId = searchParams.get("jobId")?.trim() ?? "";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [candidate, setCandidate] = useState<CandidateDetails | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let active = true;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const qs = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
        const response = await fetch(`/api/employer/candidates/${id}${qs}`, {
          cache: "no-store",
        });
        const payload = (await response.json()) as { error?: string; candidate?: CandidateDetails };

        if (!active) return;

        if (response.status === 401) {
          router.replace("/");
          return;
        }

        if (!response.ok || !payload.candidate) {
          setError(payload.error ?? "Candidate not found.");
          return;
        }

        setCandidate(payload.candidate);
      } catch {
        if (active) setError("Failed to load profile.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, router, jobId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8FB] p-6">
        <div className="mx-auto max-w-3xl">
          <div className="h-8 w-48 rounded bg-slate-200 animate-pulse mb-8" />
          <div className="rounded-2xl border border-slate-200 bg-white p-6 animate-pulse">
            <div className="h-6 w-40 rounded bg-slate-200 mb-4" />
            <div className="h-4 w-64 rounded bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !candidate) {
    return (
      <div className="min-h-screen bg-[#F7F8FB] p-6 flex flex-col items-center justify-center">
        <p className="text-slate-600 mb-4">{error || "Candidate not found."}</p>
        <Link
          href="/dashboard/employer/candidates"
          className="inline-flex items-center gap-2 text-[#2146f5] font-medium hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to candidates
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-6 py-4 flex items-center gap-4">
          <Link
            href="/dashboard/employer/candidates"
            className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to candidates
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-3xl p-6 space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-4">
            {candidate.profilePictureUrl ? (
              <div className="relative h-20 w-20 flex-shrink-0">
                <div className="h-20 w-20 rounded-full overflow-hidden border-2 border-slate-200">
                  <img
                    src={candidate.profilePictureUrl}
                    alt={candidate.fullName}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>
                {candidate.professionalSalesBlueBadge ? (
                  <span
                    className="absolute -right-0.5 -top-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#2146f5] to-[#4f7cff] shadow-md"
                    title="Professional Sales Assessment - Blue Badge"
                  >
                    <Award className="h-3.5 w-3.5 text-white" aria-hidden />
                  </span>
                ) : null}
              </div>
            ) : null}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold text-slate-900">{candidate.fullName}</h1>
                {candidate.professionalSalesBlueBadge && !candidate.profilePictureUrl ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-[#2146f5]/30 bg-[#eef2ff] px-2.5 py-0.5 text-xs font-semibold text-[#2146f5]"
                    title="Professional Sales Assessment - Blue Badge"
                  >
                    <Award className="h-3.5 w-3.5" aria-hidden />
                    Blue Badge
                  </span>
                ) : null}
              </div>
              {candidate.appliedFor ? (
                <p className="mt-1 text-sm text-slate-600">Applied for: {candidate.appliedFor}</p>
              ) : null}
              {candidate.fitPercent != null ? (
                <div className="mt-4">
                  <div className="relative h-2 w-full max-w-[300px] overflow-visible">
                    <div
                      className="absolute left-0 top-0 h-full bg-[#FF98BD] rounded-full"
                      style={{ width: "calc(33.33% - 2px)" }}
                    />
                    <div
                      className="absolute left-0 top-0 h-full bg-[#FFB561] rounded-full"
                      style={{ left: "calc(33.33% + 2px)", width: "calc(33.33% - 4px)" }}
                    />
                    <div
                      className="absolute left-0 top-0 h-full bg-[#02A391] rounded-full"
                      style={{ left: "calc(66.66% + 2px)", width: "calc(33.34% - 2px)" }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-white border-2 shadow-md z-10"
                      style={{
                        left: `calc(${Math.max(0, Math.min(100, candidate.fitPercent))}% - 8px)`,
                        borderColor:
                          candidate.fitPercent <= 33.33
                            ? "#FF98BD"
                            : candidate.fitPercent <= 66.66
                              ? "#FFB561"
                              : "#02A391",
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-700">Match: {candidate.fitPercent}%</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Personal Information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Full Name</p>
              <p className="mt-1 text-sm text-slate-900">{candidate.fullName}</p>
            </div>
            {isPrivacyMaskString(candidate.lastName) ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Last Name</p>
                <p className="mt-1 text-sm text-slate-900">{candidate.lastName}</p>
              </div>
            ) : null}
            {candidate.email ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Email</p>
                <p className="mt-1 text-sm text-slate-900">{candidate.email}</p>
              </div>
            ) : null}
            {candidate.phone ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Phone</p>
                <p
                  className={`mt-1 text-sm ${isPrivacyMaskString(candidate.phone) ? "italic text-slate-600" : "text-slate-900"}`}
                >
                  {isPrivacyMaskString(candidate.phone) ? candidate.phone : formatPhoneForDisplay(candidate.phone)}
                </p>
              </div>
            ) : null}
            {candidate.residenceCity ? (
              <div>
                <p className="text-xs font-medium text-slate-500">City of Residence</p>
                <p className="mt-1 text-sm text-slate-900">
                  {getIsraeliCityDisplayLabel(candidate.residenceCity, locale)}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Job Preferences</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {candidate.agentType ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Sales Interaction Format</p>
                <p className="mt-1 text-sm text-slate-900">
                  {parseMultiSelect(candidate.agentType)
                    .map((val) => SALES_INTERACTION_FORMAT_OPTIONS.find((o) => o.value === val)?.label ?? val)
                    .join(", ") || "-"}
                </p>
              </div>
            ) : null}
            {candidate.employmentType ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Employment Type</p>
                <p className="mt-1 text-sm text-slate-900">
                  {EMPLOYMENT_TYPE_OPTIONS.find((o) => o.value === candidate.employmentType)?.label ?? candidate.employmentType}
                </p>
              </div>
            ) : null}
            {candidate.employmentScope ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Employment Scope</p>
                <p className="mt-1 text-sm text-slate-900">
                  {parseMultiSelect(candidate.employmentScope)
                    .map((val) => EMPLOYMENT_SCOPE_OPTIONS.find((o) => o.value === val)?.label ?? val)
                    .join(", ") || "-"}
                </p>
              </div>
            ) : null}
            {candidate.jobRegion ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Job Region</p>
                <p className="mt-1 text-sm text-slate-900">
                  {parseMultiSelect(candidate.jobRegion)
                    .map((val) => JOB_REGION_OPTIONS.find((o) => o.value === val)?.label ?? val)
                    .join(", ") || "-"}
                </p>
              </div>
            ) : null}
            {candidate.availability ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Availability</p>
                <p className="mt-1 text-sm text-slate-900">
                  {AVAILABILITY_OPTIONS.find((o) => o.value === candidate.availability)?.label ?? candidate.availability}
                </p>
              </div>
            ) : null}
            {candidate.leadTypes ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Lead Types</p>
                <p className="mt-1 text-sm text-slate-900">
                  {parseMultiSelect(candidate.leadTypes)
                    .map((val) => tm(`leadOrigin.${val.trim().toLowerCase()}` as never))
                    .join(", ") || "-"}
                </p>
              </div>
            ) : null}
            {candidate.languages ? (
              <div>
                <p className="text-xs font-medium text-slate-500">Languages</p>
                <p className="mt-1 text-sm text-slate-900">
                  {parseMultiSelect(candidate.languages)
                    .map((val) => tm(`language.${val.trim().toLowerCase()}` as never))
                    .join(", ") || "-"}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {(candidate.baseSalaryExpectation || candidate.totalSalaryExpectation) ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Salary Expectations</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {candidate.baseSalaryExpectation ? (
                <div>
                  <p className="text-xs font-medium text-slate-500">Base Salary Expectation</p>
                  <p className="mt-1 text-sm text-slate-900">₪{candidate.baseSalaryExpectation.toLocaleString()}</p>
                </div>
              ) : null}
              {candidate.totalSalaryExpectation ? (
                <div>
                  <p className="text-xs font-medium text-slate-500">Total Salary Expectation</p>
                  <p className="mt-1 text-sm text-slate-900">₪{candidate.totalSalaryExpectation.toLocaleString()}</p>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {(candidate.educationInstitution || candidate.educationProgram) ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Education</h2>
            <div className="space-y-3">
              {candidate.educationInstitution ? (
                <div>
                  <p className="text-xs font-medium text-slate-500">Institution</p>
                  <p className="mt-1 text-sm text-slate-900">{candidate.educationInstitution}</p>
                </div>
              ) : null}
              {candidate.educationProgram ? (
                <div>
                  <p className="text-xs font-medium text-slate-500">Program</p>
                  <p className="mt-1 text-sm text-slate-900">{candidate.educationProgram}</p>
                </div>
              ) : null}
              {(candidate.educationStartYear || candidate.educationEndYear) ? (
                <div>
                  <p className="text-xs font-medium text-slate-500">Duration</p>
                  <p className="mt-1 text-sm text-slate-900">
                    {candidate.educationStartYear ?? "?"} – {candidate.educationEndYear ?? "Present"}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {(candidate.certificationIssuer || candidate.certificationName) ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Certification</h2>
            <div className="space-y-3">
              {candidate.certificationName ? (
                <div>
                  <p className="text-xs font-medium text-slate-500">Certification Name</p>
                  <p className="mt-1 text-sm text-slate-900">{candidate.certificationName}</p>
                </div>
              ) : null}
              {candidate.certificationIssuer ? (
                <div>
                  <p className="text-xs font-medium text-slate-500">Issuer</p>
                  <p className="mt-1 text-sm text-slate-900">{candidate.certificationIssuer}</p>
                </div>
              ) : null}
              {(candidate.certificationStartYear || candidate.certificationEndYear) ? (
                <div>
                  <p className="text-xs font-medium text-slate-500">Duration</p>
                  <p className="mt-1 text-sm text-slate-900">
                    {candidate.certificationStartYear ?? "?"} – {candidate.certificationEndYear ?? "Present"}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {candidate.employmentHistory?.length ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Employment History</h2>
            <div className="space-y-4">
              {candidate.employmentHistory.map((h, i) => (
                <div key={i} className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
                  <p className="font-semibold text-slate-900">{h.roleTitle}</p>
                  <p
                    className={`text-sm ${isPrivacyMaskString(h.companyName) ? "italic text-slate-600" : "text-slate-600"}`}
                  >
                    {h.companyName}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {h.startMonth}/{h.startYear} –{" "}
                    {h.isCurrent ? "Present" : `${h.endMonth ?? ""}/${h.endYear ?? ""}`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {candidate.assessment ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Assessment Scores</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Confidence</p>
                <p className="mt-1 text-sm text-slate-900">{candidate.assessment.confidenceScore ?? "-"}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Objection Handling</p>
                <p className="mt-1 text-sm text-slate-900">{candidate.assessment.objectionHandlingScore ?? "-"}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Proactivity</p>
                <p className="mt-1 text-sm text-slate-900">{candidate.assessment.proactivityScore ?? "-"}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Mental resilience</p>
                <p className="mt-1 text-sm text-slate-900">{candidate.assessment.resilienceScore ?? "-"}</p>
              </div>
            </div>
          </div>
        ) : null}

        {(candidate.resumeUrl ||
          candidate.coverLetterUrl ||
          candidate.introVideoUrl ||
          candidate.salesCallRecordingUrl ||
          candidate.otherFileUrl) ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Files & Documents</h2>
            <div className="space-y-2">
              {candidate.resumeUrl ? (
                <div>
                  <a
                    href={candidate.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-[#2146f5] hover:underline"
                  >
                    Resume
                  </a>
                </div>
              ) : null}
              {candidate.coverLetterUrl ? (
                <div>
                  <a href={candidate.coverLetterUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#2146f5] hover:underline">
                    Cover Letter
                  </a>
                </div>
              ) : null}
              {candidate.introVideoUrl ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-700">Introduction Video</p>
                  <video
                    src={candidate.introVideoUrl}
                    controls
                    preload="metadata"
                    playsInline
                    controlsList="nodownload noremoteplayback noplaybackrate"
                    disablePictureInPicture
                    onContextMenu={(e) => e.preventDefault()}
                    className="w-full max-h-[360px] rounded-lg bg-black"
                  />
                </div>
              ) : null}
              {candidate.salesCallRecordingUrl ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-700">Sales Call Recording</p>
                  <audio
                    src={candidate.salesCallRecordingUrl}
                    controls
                    preload="metadata"
                    controlsList="nodownload noremoteplayback noplaybackrate"
                    onContextMenu={(e) => e.preventDefault()}
                    className="w-full"
                  />
                </div>
              ) : null}
              {candidate.otherFileUrl ? (
                <div>
                  <a href={candidate.otherFileUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#2146f5] hover:underline">
                    Other File
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
