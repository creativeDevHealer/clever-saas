"use client";

import { useEffect, useState } from "react";
import { Award, X } from "lucide-react";
import { isPrivacyMaskString } from "@/lib/employer-candidate-privacy";

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "U";
  if (chunks.length === 1) return chunks[0].slice(0, 1).toUpperCase();
  return `${chunks[0].slice(0, 1)}${chunks[chunks.length - 1].slice(0, 1)}`.toUpperCase();
}

function field(label: string, value: string | number | null | undefined, opts?: { preWrap?: boolean }) {
  if (value == null || value === "") return null;
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-sm text-slate-700 ${opts?.preWrap ? "whitespace-pre-wrap" : ""}`}>{String(value)}</p>
    </div>
  );
}

export function CandidateProfileModalContent({ candidate }: { candidate: Record<string, unknown> }) {
  const fullName = candidate.fullName as string | undefined;
  const lastName = candidate.lastName as string | null | undefined;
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
  const employmentHistory = candidate.employmentHistory as Array<{ roleTitle?: string; companyName?: string; startYear?: number; endYear?: number | null }> | undefined;
  const assessment = candidate.assessment as { confidenceScore?: number | null; objectionHandlingScore?: number | null; proactivityScore?: number | null; resilienceScore?: number | null } | null | undefined;
  const professionalSalesBlueBadge = Boolean(candidate.professionalSalesBlueBadge);
  const resumeUrl = candidate.resumeUrl as string | null | undefined;
  const coverLetterUrl = candidate.coverLetterUrl as string | null | undefined;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="flex items-center gap-4">
        {profilePictureUrl ? (
          <div className="relative h-16 w-16 shrink-0">
            <img
              src={profilePictureUrl}
              alt={fullName ?? "Candidate"}
              className="h-16 w-16 rounded-full object-cover border-2 border-slate-200"
            />
            {professionalSalesBlueBadge ? (
              <span
                className="absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#2146f5] to-[#4f7cff] shadow-md"
                title="Professional Sales Assessment — Blue Badge"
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
                title="Professional Sales Assessment — Blue Badge"
              >
                <Award className="h-3 w-3 text-white" aria-hidden />
              </span>
            ) : null}
          </div>
        )}
        <div className="flex-1 min-w-0">{field("Name", fullName)}</div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Contact</h3>
        <div className="space-y-3">
          {field("Email", email)}
          {phone ? (
            <div>
              <p className="text-xs font-medium text-slate-500">Phone</p>
              <p
                className={`mt-1 text-sm ${isPrivacyMaskString(phone) ? "text-slate-600" : "text-slate-700"}`}
              >
                {phone}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Profile</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("Agent type", agentType)}
          {field("Job region", jobRegion)}
          {field("Residence city", residenceCity)}
          {field("Employment type", employmentType)}
          {field("Employment scope", employmentScope)}
          {field("Languages", languages)}
          {field("Lead types", leadTypes)}
          {field("Availability", availability)}
        </div>
      </div>

      {(baseSalaryExpectation != null || totalSalaryExpectation != null) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Salary expectations (₪/month)</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {baseSalaryExpectation != null ? field("Base salary expectation", baseSalaryExpectation.toLocaleString()) : null}
            {totalSalaryExpectation != null ? field("Total salary expectation", totalSalaryExpectation.toLocaleString()) : null}
          </div>
        </div>
      )}

      {(educationInstitution || educationProgram) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Education</h3>
          <div className="space-y-3">
            {field("Institution", educationInstitution)}
            {field("Program", educationProgram)}
            {(educationStartYear != null || educationEndYear != null) && (
              <div>
                <p className="text-xs font-medium text-slate-500">Years</p>
                <p className="mt-1 text-sm text-slate-700">
                  {educationStartYear ?? "?"} – {educationEndYear ?? "Present"}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {employmentHistory && employmentHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Employment history</h3>
          <ul className="space-y-3">
            {employmentHistory.map((entry, i) => (
              <li key={i} className="text-sm text-slate-700">
                <span className="font-medium">{entry.roleTitle ?? "—"}</span>
                {entry.companyName ? (
                  <>
                    {" at "}
                    <span
                      className={
                        isPrivacyMaskString(entry.companyName)
                          ? "text-slate-600"
                          : ""
                      }
                    >
                      {entry.companyName}
                    </span>
                  </>
                ) : null}
                {entry.startYear != null || entry.endYear != null
                  ? ` (${entry.startYear ?? "?"} – ${entry.endYear ?? "Present"})`
                  : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {assessment && (assessment.confidenceScore != null || assessment.objectionHandlingScore != null || assessment.proactivityScore != null || assessment.resilienceScore != null) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Assessment scores</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {assessment.confidenceScore != null ? field("Confidence", assessment.confidenceScore) : null}
            {assessment.objectionHandlingScore != null ? field("Objection handling", assessment.objectionHandlingScore) : null}
            {assessment.proactivityScore != null ? field("Proactivity", assessment.proactivityScore) : null}
            {assessment.resilienceScore != null ? field("Resilience", assessment.resilienceScore) : null}
          </div>
        </div>
      )}

      {(resumeUrl || coverLetterUrl) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Attachments</h3>
          <div className="flex flex-wrap gap-2">
            {resumeUrl ? (
              <a href={resumeUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#2146f5] hover:underline">
                Resume
              </a>
            ) : null}
            {coverLetterUrl ? (
              <a href={coverLetterUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#2146f5] hover:underline">
                Cover letter
              </a>
            ) : null}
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
};

export function EmployerCandidateProfileModal({
  open,
  onClose,
  candidateId,
  title = "Candidate profile",
  overlayZClass = "z-50",
}: EmployerCandidateProfileModalProps) {
  const [profileModalData, setProfileModalData] = useState<Record<string, unknown> | null>(null);
  const [profileModalLoading, setProfileModalLoading] = useState(false);

  useEffect(() => {
    if (!open || !candidateId) {
      setProfileModalData(null);
      return;
    }
    let active = true;
    setProfileModalLoading(true);
    fetch(`/api/employer/candidates/${candidateId}`, { cache: "no-store" })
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
  }, [open, candidateId]);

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
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 flex-shrink-0">
          <h2 id="employer-candidate-profile-modal-title" className="text-lg font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {profileModalLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-5 w-40 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-200" />
              <div className="h-4 w-4/5 rounded bg-slate-200" />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="h-16 rounded-xl bg-slate-200" />
                <div className="h-16 rounded-xl bg-slate-200" />
              </div>
            </div>
          ) : profileModalData ? (
            <CandidateProfileModalContent candidate={profileModalData} />
          ) : (
            <p className="text-sm text-slate-500 py-6">Could not load candidate profile.</p>
          )}
        </div>
      </div>
    </div>
  );
}
