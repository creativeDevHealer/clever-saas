"use client";

import { FormEvent, useMemo, useState } from "react";

import { type EmployerPosting } from "./ads-types";

export type EmployerJobPostingPayload = {
  title: string;
  description: string | null;
  anonymous: boolean;
  agentType: string;
  availability: string;
  leadTypes: string;
  baseSalary: number;
  totalSalary: number;
  region: string;
  city: string;
  positionScope: string;
  employmentType: string;
  interactionType: string;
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

const agentTypeOptions = [
  "Phone Sales",
  "Field Sales",
  "In-Person Sales",
  "Online Sales",
  "Commission-Only",
];

const availabilityOptions = [
  "Immediate",
  "Within 1 week",
  "Within 2 weeks",
  "Within 1 month",
];

const leadTypeOptions = ["Hot leads", "Warm leads", "Cold leads", "Self-generated"];
const positionScopeOptions = ["Full-time", "Part-time", "Shift-based"];
const employmentTypeOptions = ["Employee", "Freelancer", "Hybrid"];
const interactionTypeOptions = ["Phone", "Zoom", "Face-to-face", "Mixed"];

type FormState = {
  title: string;
  description: string;
  anonymous: boolean;
  agentType: string;
  availability: string;
  leadTypes: string[];
  baseSalary: string;
  totalSalary: string;
  region: string;
  city: string;
  positionScope: string;
  employmentType: string;
  interactionType: string;
  optionalFieldsJson: string;
};

const emptyState: FormState = {
  title: "",
  description: "",
  anonymous: false,
  agentType: "",
  availability: "",
  leadTypes: [],
  baseSalary: "",
  totalSalary: "",
  region: "",
  city: "",
  positionScope: "",
  employmentType: "",
  interactionType: "",
  optionalFieldsJson: "",
};

function parseLeadTypes(value: string | null | undefined) {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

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
    agentType: initialPosting.rawAgentType ?? "",
    availability: initialPosting.availability ?? "",
    leadTypes: parseLeadTypes(initialPosting.leadTypes),
    baseSalary:
      initialPosting.baseSalary != null ? String(initialPosting.baseSalary) : "",
    totalSalary:
      initialPosting.totalSalary != null ? String(initialPosting.totalSalary) : "",
    region: initialPosting.region === "-" ? "" : initialPosting.region,
    city: initialPosting.city ?? "",
    positionScope: initialPosting.positionScope ?? "",
    employmentType: initialPosting.employmentType ?? "",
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
      hasText(form.agentType),
      hasText(form.availability),
      form.leadTypes.length > 0,
      hasText(form.baseSalary),
      hasText(form.totalSalary),
      hasText(form.region),
      hasText(form.city),
      hasText(form.positionScope),
      hasText(form.employmentType),
      hasText(form.interactionType),
    ];
    return checks.filter(Boolean).length;
  }, [form]);

  const allMandatoryReady = completedMandatoryCount === 10;

  const toggleLeadType = (value: string) => {
    setForm((prev) => ({
      ...prev,
      leadTypes: prev.leadTypes.includes(value)
        ? prev.leadTypes.filter((item) => item !== value)
        : [...prev.leadTypes, value],
    }));
  };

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
      agentType: form.agentType.trim(),
      availability: form.availability.trim(),
      leadTypes: form.leadTypes.join(", "),
      baseSalary: Math.round(baseSalary),
      totalSalary: Math.round(totalSalary),
      region: form.region.trim(),
      city: form.city.trim(),
      positionScope: form.positionScope.trim(),
      employmentType: form.employmentType.trim(),
      interactionType: form.interactionType.trim(),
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

            <label className="text-sm font-medium text-slate-700">
              1. Agent type
              <select
                value={form.agentType}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, agentType: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              >
                <option value="">Select</option>
                {agentTypeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-slate-700">
              2. Availability
              <select
                value={form.availability}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, availability: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              >
                <option value="">Select</option>
                {availabilityOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <div className="text-sm font-medium text-slate-700 md:col-span-2">
              3. Lead types
              <div className="mt-2 flex flex-wrap gap-2">
                {leadTypeOptions.map((option) => {
                  const selected = form.leadTypes.includes(option);
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => toggleLeadType(option)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        selected
                          ? "bg-[#2146f5] text-white"
                          : "bg-[#E8EEFF] text-[#1c3ed6]"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="text-sm font-medium text-slate-700">
              4. Base salary
              <input
                value={form.baseSalary}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, baseSalary: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              5. Total salary
              <input
                value={form.totalSalary}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, totalSalary: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              6. Region
              <input
                value={form.region}
                onChange={(event) => setForm((prev) => ({ ...prev, region: event.target.value }))}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              7. City
              <input
                value={form.city}
                onChange={(event) => setForm((prev) => ({ ...prev, city: event.target.value }))}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              8. Position scope
              <select
                value={form.positionScope}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, positionScope: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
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
              9. Employment type
              <select
                value={form.employmentType}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, employmentType: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
              >
                <option value="">Select</option>
                {employmentTypeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              10. Interaction type
              <select
                value={form.interactionType}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, interactionType: event.target.value }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm focus:outline-none"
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
                className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm focus:outline-none"
                placeholder='{"language":"he","priority":"high"}'
              />
            </label>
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
