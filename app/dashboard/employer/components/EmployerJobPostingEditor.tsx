"use client";

import { FormEvent, useMemo, useState } from "react";

import { type EmployerPosting } from "./ads-types";
import {
  AGENT_TYPE_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_EXTENT_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  EXPERIENCE_BRACKET_OPTIONS,
  GEOGRAPHIC_FOCUS_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";

export type EmployerJobPostingPayload = {
  title: string;
  description: string | null;
  anonymous: boolean;
  agentType: string;
  leadTypes: string;
  geographicFocus: string;
  languages: string;
  employmentExtent: string;
  experienceBracket: string;
  customerTypes: string;
  baseSalary: number;
  totalSalary: number;
  employmentType: string;
  availability: string | null;
  region: string | null;
  city: string | null;
  positionScope: string | null;
  interactionType: string | null;
  optionalFieldsJson: string | null;
};

type EmployerJobPostingEditorProps = {
  open: boolean;
  mode: "create" | "edit";
  initialPosting?: EmployerPosting | null;
  submitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (payload: EmployerJobPostingPayload) => void;
};

const availabilityOptions = [
  "Immediate",
  "Within 1 week",
  "Within 2 weeks",
  "Within 1 month",
];

const positionScopeOptions = ["Full-time", "Part-time", "Shift-based"];
const interactionTypeOptions = ["Phone", "Zoom", "Face-to-face", "Mixed"];

type FormState = {
  title: string;
  description: string;
  anonymous: boolean;
  agentTypes: string[];
  leadTypes: string[];
  geographicFocus: string[];
  languages: string[];
  employmentExtent: string;
  experienceBracket: string[];
  customerTypes: string[];
  baseSalary: string;
  totalSalary: string;
  employmentType: string;
  availability: string;
  region: string;
  city: string;
  positionScope: string;
  interactionType: string;
  optionalFieldsJson: string;
};

const emptyState: FormState = {
  title: "",
  description: "",
  anonymous: false,
  agentTypes: [],
  leadTypes: [],
  geographicFocus: [],
  languages: [],
  employmentExtent: "",
  experienceBracket: [],
  customerTypes: [],
  baseSalary: "",
  totalSalary: "",
  employmentType: "",
  availability: "",
  region: "",
  city: "",
  positionScope: "",
  interactionType: "",
  optionalFieldsJson: "",
};

function hasText(value: string) {
  return value.trim().length > 0;
}

function buildInitialForm(initialPosting?: EmployerPosting | null): FormState {
  if (!initialPosting) {
    return emptyState;
  }

  return {
    title: initialPosting.title,
    description: initialPosting.description ?? "",
    anonymous: initialPosting.anonymous,
    agentTypes: parseMultiSelect(initialPosting.rawAgentType),
    leadTypes: parseMultiSelect(initialPosting.leadTypes),
    geographicFocus: parseMultiSelect(initialPosting.geographicFocus),
    languages: parseMultiSelect(initialPosting.languages),
    employmentExtent: initialPosting.employmentExtent ?? "",
    experienceBracket: parseMultiSelect(initialPosting.experienceBracket),
    customerTypes: parseMultiSelect(initialPosting.customerTypes),
    baseSalary:
      initialPosting.baseSalary != null ? String(initialPosting.baseSalary) : "",
    totalSalary:
      initialPosting.totalSalary != null ? String(initialPosting.totalSalary) : "",
    employmentType: initialPosting.employmentType ?? "",
    availability: initialPosting.availability ?? "",
    region: initialPosting.region === "-" ? "" : initialPosting.region,
    city: initialPosting.city ?? "",
    positionScope: initialPosting.positionScope ?? "",
    interactionType: initialPosting.interactionType ?? "",
    optionalFieldsJson: initialPosting.optionalFieldsJson ?? "",
  };
}

export default function EmployerJobPostingEditor({
  open,
  mode,
  initialPosting,
  submitting,
  error,
  onClose,
  onSubmit,
}: EmployerJobPostingEditorProps) {
  const [form, setForm] = useState<FormState>(() => buildInitialForm(initialPosting));
  const [localError, setLocalError] = useState("");

  const completedMandatoryCount = useMemo(() => {
    const checks = [
      form.leadTypes.length > 0,
      form.agentTypes.length > 0,
      hasText(form.employmentType),
      form.geographicFocus.length > 0,
      form.languages.length > 0,
      hasText(form.employmentExtent),
      form.experienceBracket.length > 0,
      form.customerTypes.length > 0,
      hasText(form.baseSalary),
      hasText(form.totalSalary),
    ];
    return checks.filter(Boolean).length;
  }, [form]);

  const allMandatoryReady = completedMandatoryCount === 10;

  const toggleValue = (values: string[], value: string) =>
    values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError("");

    if (!hasText(form.title)) {
      setLocalError("Job title is required.");
      return;
    }

    if (!allMandatoryReady) {
      setLocalError("All 10 mandatory criteria are required.");
      return;
    }

    const baseSalary = Number(form.baseSalary.replace(/,/g, "").trim());
    const totalSalary = Number(form.totalSalary.replace(/,/g, "").trim());
    if (!Number.isFinite(baseSalary) || !Number.isFinite(totalSalary)) {
      setLocalError("Salary fields must be valid numbers.");
      return;
    }
    if (totalSalary < baseSalary) {
      setLocalError("Total salary must be greater than or equal to base salary.");
      return;
    }

    onSubmit({
      title: form.title.trim(),
      description: hasText(form.description) ? form.description.trim() : null,
      anonymous: form.anonymous,
      agentType: serializeMultiSelect(form.agentTypes),
      leadTypes: serializeMultiSelect(form.leadTypes),
      geographicFocus: serializeMultiSelect(form.geographicFocus),
      languages: serializeMultiSelect(form.languages),
      employmentExtent: form.employmentExtent.trim(),
      experienceBracket: serializeMultiSelect(form.experienceBracket),
      customerTypes: serializeMultiSelect(form.customerTypes),
      baseSalary: Math.round(baseSalary),
      totalSalary: Math.round(totalSalary),
      employmentType: form.employmentType.trim(),
      availability: hasText(form.availability) ? form.availability.trim() : null,
      region: hasText(form.region) ? form.region.trim() : null,
      city: hasText(form.city) ? form.city.trim() : null,
      positionScope: hasText(form.positionScope) ? form.positionScope.trim() : null,
      interactionType: hasText(form.interactionType) ? form.interactionType.trim() : null,
      optionalFieldsJson: hasText(form.optionalFieldsJson)
        ? form.optionalFieldsJson.trim()
        : null,
    });
  };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
      <div className="w-full max-w-4xl rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]">
        <div className="flex items-start justify-between gap-4" dir="rtl">
          <div className="text-right">
            <h2 className="text-xl font-semibold">
              {mode === "create" ? "Create job posting" : "Edit job posting"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Complete all 10 mandatory criteria before publish.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
          >
            Close
          </button>
        </div>

        <form className="mt-5 space-y-5" onSubmit={handleSubmit} dir="rtl">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Job title
              <input
                value={form.title}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Description
              <textarea
                rows={3}
                value={form.description}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, description: event.target.value }))
                }
                className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              <span className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.anonymous}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, anonymous: event.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Hide company identity for this posting
              </span>
            </label>

            <div className="text-sm font-medium text-slate-700 md:col-span-2">
              1. Agent type (select all that apply)
              <div className="mt-2 flex flex-wrap gap-2">
                {AGENT_TYPE_OPTIONS.map((option) => {
                  const selected = form.agentTypes.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          agentTypes: toggleValue(prev.agentTypes, option.value),
                        }))
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        selected
                          ? "bg-[#2146f5] text-white"
                          : "bg-[#E8EEFF] text-[#1c3ed6]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="text-sm font-medium text-slate-700">
              2. Employment type
              <select
                value={form.employmentType}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, employmentType: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              >
                <option value="">Select</option>
                {EMPLOYMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              3. Geographic focus
              <div className="mt-2 flex flex-wrap gap-2">
                {GEOGRAPHIC_FOCUS_OPTIONS.map((option) => {
                  const selected = form.geographicFocus.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          geographicFocus: toggleValue(prev.geographicFocus, option.value),
                        }))
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        selected
                          ? "bg-[#2146f5] text-white"
                          : "bg-[#E8EEFF] text-[#1c3ed6]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </label>

            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              4. Languages
              <div className="mt-2 flex flex-wrap gap-2">
                {LANGUAGE_OPTIONS.map((option) => {
                  const selected = form.languages.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          languages: toggleValue(prev.languages, option.value),
                        }))
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        selected
                          ? "bg-[#2146f5] text-white"
                          : "bg-[#E8EEFF] text-[#1c3ed6]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </label>

            <label className="text-sm font-medium text-slate-700">
              5. Employment extent
              <select
                value={form.employmentExtent}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, employmentExtent: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              >
                <option value="">Select</option>
                {EMPLOYMENT_EXTENT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-slate-700">
              6. Base salary
              <input
                value={form.baseSalary}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, baseSalary: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
                inputMode="numeric"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              7. Total salary
              <input
                value={form.totalSalary}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, totalSalary: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
                inputMode="numeric"
              />
            </label>

            <div className="text-sm font-medium text-slate-700 md:col-span-2">
              8. Lead origin (select all that apply)
              <div className="mt-2 flex flex-wrap gap-2">
                {LEAD_ORIGIN_OPTIONS.map((option) => {
                  const selected = form.leadTypes.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          leadTypes: toggleValue(prev.leadTypes, option.value),
                        }))
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        selected
                          ? "bg-[#2146f5] text-white"
                          : "bg-[#E8EEFF] text-[#1c3ed6]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="text-sm font-medium text-slate-700 md:col-span-2">
              9. Experience bracket
              <div className="mt-2 flex flex-wrap gap-2">
                {EXPERIENCE_BRACKET_OPTIONS.map((option) => {
                  const selected = form.experienceBracket.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          experienceBracket: toggleValue(
                            prev.experienceBracket,
                            option.value,
                          ),
                        }))
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        selected
                          ? "bg-[#2146f5] text-white"
                          : "bg-[#E8EEFF] text-[#1c3ed6]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="text-sm font-medium text-slate-700 md:col-span-2">
              10. Customer types
              <div className="mt-2 flex flex-wrap gap-2">
                {CUSTOMER_TYPE_OPTIONS.map((option) => {
                  const selected = form.customerTypes.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          customerTypes: toggleValue(prev.customerTypes, option.value),
                        }))
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        selected
                          ? "bg-[#2146f5] text-white"
                          : "bg-[#E8EEFF] text-[#1c3ed6]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-2">
              <p className="text-sm font-semibold text-slate-900">Optional details</p>
              <p className="mt-1 text-xs text-slate-500">
                These fields are optional and do not affect the mandatory criteria count.
              </p>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Availability
                  <select
                    value={form.availability}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, availability: event.target.value }))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none"
                  >
                    <option value="">Select</option>
                    {availabilityOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Region
                  <input
                    value={form.region}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, region: event.target.value }))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  City
                  <input
                    value={form.city}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, city: event.target.value }))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Position scope
                  <select
                    value={form.positionScope}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, positionScope: event.target.value }))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none"
                  >
                    <option value="">Select</option>
                    {positionScopeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Interaction type
                  <select
                    value={form.interactionType}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, interactionType: event.target.value }))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none"
                  >
                    <option value="">Select</option>
                    {interactionTypeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700 md:col-span-2">
                  Optional structured metadata (JSON)
                  <textarea
                    rows={2}
                    value={form.optionalFieldsJson}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, optionalFieldsJson: event.target.value }))
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none"
                    placeholder='{"language":"he","priority":"high"}'
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#dbe4ff] bg-[#f8faff] px-4 py-3 text-sm">
            <p className="font-semibold text-slate-900">
              Mandatory criteria: {completedMandatoryCount}/10
            </p>
            <p className="text-xs text-slate-500">
              Posting can be published only when all mandatory criteria are completed.
            </p>
          </div>

          {localError || error ? (
            <p className="text-sm font-medium text-red-600">{localError || error}</p>
          ) : null}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "Create posting"
                  : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
