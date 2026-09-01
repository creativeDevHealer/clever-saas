"use client";

/**
 * Editable view of a candidate's own profile answers.
 *
 * These are the fields the candidate normally fills in during onboarding.
 * Support needs to be able to write them so a profile can be completed for
 * someone who is stuck or hit a technical problem — the alternative was
 * telling them to retry the wizard.
 *
 * Saving matching criteria makes the candidate's match table stale; the API
 * recomputes it, so nothing here has to.
 */

import { useState } from "react";
import { toast } from "sonner";

import {
  AVAILABILITY_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";

import { DetailCard, DetailRow } from "./ui";

type Option = { value: string; label: string };

export type EditableCandidateProfile = {
  jobRegion: string | null;
  agentType: string | null;
  availability: string | null;
  employmentScope: string | null;
  employmentType: string | null;
  leadTypes: string | null;
  languages: string | null;
  baseSalaryExpectation: number | null;
  totalSalaryExpectation: number | null;
  about: string | null;
  achievements: string | null;
  educationInstitution: string | null;
  educationProgram: string | null;
  educationStartYear: number | null;
  educationEndYear: number | null;
  certificationIssuer: string | null;
  certificationName: string | null;
  certificationStartYear: number | null;
  certificationEndYear: number | null;
};

/**
 * Criteria that hold several values are stored as one delimited string, exactly
 * as the candidate profile page writes them — so the same parse/serialize
 * helpers are reused here rather than inventing a second encoding.
 */
type MultiFieldKey =
  | "jobRegion"
  | "agentType"
  | "employmentScope"
  | "leadTypes"
  | "languages";

type FormState = {
  jobRegion: string[];
  agentType: string[];
  employmentScope: string[];
  leadTypes: string[];
  languages: string[];
  availability: string;
  employmentType: string;
  baseSalaryExpectation: string;
  totalSalaryExpectation: string;
  about: string;
  achievements: string;
  educationInstitution: string;
  educationProgram: string;
  educationStartYear: string;
  educationEndYear: string;
  certificationIssuer: string;
  certificationName: string;
  certificationStartYear: string;
  certificationEndYear: string;
};

function toForm(profile: EditableCandidateProfile): FormState {
  const num = (value: number | null) => (value == null ? "" : String(value));
  return {
    jobRegion: parseMultiSelect(profile.jobRegion),
    agentType: parseMultiSelect(profile.agentType),
    employmentScope: parseMultiSelect(profile.employmentScope),
    leadTypes: parseMultiSelect(profile.leadTypes),
    languages: parseMultiSelect(profile.languages),
    availability: profile.availability ?? "",
    employmentType: profile.employmentType ?? "",
    baseSalaryExpectation: num(profile.baseSalaryExpectation),
    totalSalaryExpectation: num(profile.totalSalaryExpectation),
    about: profile.about ?? "",
    achievements: profile.achievements ?? "",
    educationInstitution: profile.educationInstitution ?? "",
    educationProgram: profile.educationProgram ?? "",
    educationStartYear: num(profile.educationStartYear),
    educationEndYear: num(profile.educationEndYear),
    certificationIssuer: profile.certificationIssuer ?? "",
    certificationName: profile.certificationName ?? "",
    certificationStartYear: num(profile.certificationStartYear),
    certificationEndYear: num(profile.certificationEndYear),
  };
}

/** Blank means "clear this field", so it maps to null rather than 0. */
function toNumberOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

/** Renders stored slugs using their human labels, ignoring unknown values. */
function labelsFor(stored: string | null, options: readonly Option[]): string {
  const values = parseMultiSelect(stored);
  if (values.length === 0) return "";
  return values
    .map((value) => options.find((o) => o.value === value)?.label ?? value)
    .join(", ");
}

function labelFor(stored: string | null, options: readonly Option[]): string {
  if (!stored) return "";
  return options.find((o) => o.value === stored)?.label ?? stored;
}

function TextRow({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
      />
    </label>
  );
}

function SelectRow({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly Option[];
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
      >
        <option value="">— Not set —</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function MultiRow({
  label,
  values,
  options,
  onToggle,
}: {
  label: string;
  values: string[];
  options: readonly Option[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const active = values.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onToggle(o.value)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition ${
                active
                  ? "bg-slate-900 text-white ring-slate-900"
                  : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function CandidateProfileEditor({
  candidateUserId,
  profile,
  onSaved,
}: {
  candidateUserId: string;
  /** Null when the candidate has no profile row yet — nothing is editable. */
  profile: EditableCandidateProfile | null;
  onSaved: () => void | Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);

  const startEditing = () => {
    if (!profile) return;
    setForm(toForm(profile));
    setEditing(true);
  };

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const toggleMulti = (key: MultiFieldKey) => (value: string) =>
    setForm((prev) => {
      if (!prev) return prev;
      const current = prev[key];
      return {
        ...prev,
        [key]: current.includes(value)
          ? current.filter((v) => v !== value)
          : [...current, value],
      };
    });

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/candidates/${candidateUserId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobRegion: serializeMultiSelect(form.jobRegion) || null,
          agentType: serializeMultiSelect(form.agentType) || null,
          employmentScope: serializeMultiSelect(form.employmentScope) || null,
          leadTypes: serializeMultiSelect(form.leadTypes) || null,
          languages: serializeMultiSelect(form.languages) || null,
          availability: form.availability || null,
          employmentType: form.employmentType || null,
          baseSalaryExpectation: toNumberOrNull(form.baseSalaryExpectation),
          totalSalaryExpectation: toNumberOrNull(form.totalSalaryExpectation),
          about: form.about.trim() || null,
          achievements: form.achievements.trim() || null,
          educationInstitution: form.educationInstitution.trim() || null,
          educationProgram: form.educationProgram.trim() || null,
          educationStartYear: toNumberOrNull(form.educationStartYear),
          educationEndYear: toNumberOrNull(form.educationEndYear),
          certificationIssuer: form.certificationIssuer.trim() || null,
          certificationName: form.certificationName.trim() || null,
          certificationStartYear: toNumberOrNull(form.certificationStartYear),
          certificationEndYear: toNumberOrNull(form.certificationEndYear),
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error ?? "Update failed");
      }
      toast.success("Profile saved. Matches will refresh shortly.");
      setEditing(false);
      await onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DetailCard
      title="Profile & matching criteria"
      actions={
        editing ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60"
            >
              Save
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={startEditing}
            disabled={!profile}
            className="text-xs font-medium text-slate-500 transition hover:text-slate-700 disabled:opacity-40"
          >
            Edit
          </button>
        )
      }
    >
      {editing && form ? (
        <div className="space-y-4">
          <MultiRow
            label="Job region"
            values={form.jobRegion}
            options={JOB_REGION_OPTIONS}
            onToggle={toggleMulti("jobRegion")}
          />
          <MultiRow
            label="Agent type"
            values={form.agentType}
            options={SALES_INTERACTION_FORMAT_OPTIONS}
            onToggle={toggleMulti("agentType")}
          />
          <MultiRow
            label="Employment scope"
            values={form.employmentScope}
            options={EMPLOYMENT_SCOPE_OPTIONS}
            onToggle={toggleMulti("employmentScope")}
          />
          <MultiRow
            label="Lead types"
            values={form.leadTypes}
            options={LEAD_ORIGIN_OPTIONS}
            onToggle={toggleMulti("leadTypes")}
          />
          <MultiRow
            label="Languages"
            values={form.languages}
            options={LANGUAGE_OPTIONS}
            onToggle={toggleMulti("languages")}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectRow
              label="Availability"
              value={form.availability}
              onChange={(v) => setField("availability", v)}
              options={AVAILABILITY_OPTIONS}
            />
            <SelectRow
              label="Employment type"
              value={form.employmentType}
              onChange={(v) => setField("employmentType", v)}
              options={EMPLOYMENT_TYPE_OPTIONS}
            />
            <TextRow
              label="Base salary expectation (₪)"
              type="number"
              value={form.baseSalaryExpectation}
              onChange={(v) => setField("baseSalaryExpectation", v)}
            />
            <TextRow
              label="Total salary expectation (₪)"
              type="number"
              value={form.totalSalaryExpectation}
              onChange={(v) => setField("totalSalaryExpectation", v)}
            />
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            About
            <textarea
              value={form.about}
              rows={3}
              onChange={(e) => setField("about", e.target.value)}
              className="resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Achievements
            <textarea
              value={form.achievements}
              rows={3}
              onChange={(e) => setField("achievements", e.target.value)}
              className="resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextRow
              label="Education institution"
              value={form.educationInstitution}
              onChange={(v) => setField("educationInstitution", v)}
            />
            <TextRow
              label="Education program"
              value={form.educationProgram}
              onChange={(v) => setField("educationProgram", v)}
            />
            <TextRow
              label="Education start year"
              type="number"
              value={form.educationStartYear}
              onChange={(v) => setField("educationStartYear", v)}
            />
            <TextRow
              label="Education end year"
              type="number"
              value={form.educationEndYear}
              onChange={(v) => setField("educationEndYear", v)}
            />
            <TextRow
              label="Certification issuer"
              value={form.certificationIssuer}
              onChange={(v) => setField("certificationIssuer", v)}
            />
            <TextRow
              label="Certification name"
              value={form.certificationName}
              onChange={(v) => setField("certificationName", v)}
            />
            <TextRow
              label="Certification start year"
              type="number"
              value={form.certificationStartYear}
              onChange={(v) => setField("certificationStartYear", v)}
            />
            <TextRow
              label="Certification end year"
              type="number"
              value={form.certificationEndYear}
              onChange={(v) => setField("certificationEndYear", v)}
            />
          </div>
        </div>
      ) : (
        <dl className="divide-y divide-slate-50">
          <DetailRow label="Job region">
            {labelsFor(profile?.jobRegion ?? null, JOB_REGION_OPTIONS)}
          </DetailRow>
          <DetailRow label="Agent type">
            {labelsFor(profile?.agentType ?? null, SALES_INTERACTION_FORMAT_OPTIONS)}
          </DetailRow>
          <DetailRow label="Availability">
            {labelFor(profile?.availability ?? null, AVAILABILITY_OPTIONS)}
          </DetailRow>
          <DetailRow label="Employment scope">
            {labelsFor(profile?.employmentScope ?? null, EMPLOYMENT_SCOPE_OPTIONS)}
          </DetailRow>
          <DetailRow label="Employment type">
            {labelFor(profile?.employmentType ?? null, EMPLOYMENT_TYPE_OPTIONS)}
          </DetailRow>
          <DetailRow label="Lead types">
            {labelsFor(profile?.leadTypes ?? null, LEAD_ORIGIN_OPTIONS)}
          </DetailRow>
          <DetailRow label="Languages">
            {labelsFor(profile?.languages ?? null, LANGUAGE_OPTIONS)}
          </DetailRow>
          <DetailRow label="Base salary expectation">
            {profile?.baseSalaryExpectation?.toLocaleString()}
          </DetailRow>
          <DetailRow label="Total salary expectation">
            {profile?.totalSalaryExpectation?.toLocaleString()}
          </DetailRow>
          <DetailRow label="About">{profile?.about}</DetailRow>
          <DetailRow label="Achievements">{profile?.achievements}</DetailRow>
          <DetailRow label="Education">
            {[profile?.educationProgram, profile?.educationInstitution]
              .filter(Boolean)
              .join(" · ")}
          </DetailRow>
          <DetailRow label="Certification">
            {[profile?.certificationName, profile?.certificationIssuer]
              .filter(Boolean)
              .join(" · ")}
          </DetailRow>
        </dl>
      )}
    </DetailCard>
  );
}
