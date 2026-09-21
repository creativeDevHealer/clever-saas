"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  CUSTOMER_TYPE_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";

import StartSupportButton from "../../components/StartSupportButton";
import {
  DetailCard,
  DetailRow,
  EmptyState,
  PageHeader,
  StatusBadge,
  Td,
  Th,
  formatDate,
} from "../../components/ui";

type JobDetail = {
  id: string;
  title: string;
  description: string | null;
  status: "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED";
  adDuration: number | null;
  jobRegion: string | null;
  workLocation: string | null;
  employmentScope: string | null;
  employmentType: string | null;
  keyResponsibilities: string | null;
  minimumRequirements: string | null;
  requiredExperience: string | null;
  languagesRequired: string | null;
  leadOrigin: string | null;
  customerTypes: string | null;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
  maximumTotalCompensation: number | null;
  hideBaseSalary: boolean;
  hideAverageTotalCompensation: boolean;
  mandatoryCriteriaCount: number;
  viewsCount: number;
  createdAt: string;
  publishedAt: string | null;
  expiresAt: string | null;
  employer: {
    companyName: string | null;
    contactName: string | null;
    user: { id: string; email: string; phone: string | null; fullName: string };
  };
  applications: Array<{
    id: string;
    stage: string;
    createdAt: string;
    candidate: { user: { id: string; fullName: string; email: string } };
  }>;
  invitations: Array<{
    id: string;
    createdAt: string;
    candidate: { user: { id: string; fullName: string } };
  }>;
  _count: { matches: number };
};

type EditForm = {
  title: string;
  description: string;
  keyResponsibilities: string;
  minimumRequirements: string;
  jobRegion: string;
  workLocation: string;
  employmentScope: string;
  employmentType: string;
  requiredExperience: string;
  adDuration: string;
  languagesRequired: string[];
  leadOrigin: string[];
  customerTypes: string[];
  baseSalary: string;
  averageTotalCompensation: string;
  maximumTotalCompensation: string;
  hideBaseSalary: boolean;
  hideAverageTotalCompensation: boolean;
};

const EMPTY_FORM: EditForm = {
  title: "",
  description: "",
  keyResponsibilities: "",
  minimumRequirements: "",
  jobRegion: "",
  workLocation: "",
  employmentScope: "",
  employmentType: "",
  requiredExperience: "",
  adDuration: "",
  languagesRequired: [],
  leadOrigin: [],
  customerTypes: [],
  baseSalary: "",
  averageTotalCompensation: "",
  maximumTotalCompensation: "",
  hideBaseSalary: false,
  hideAverageTotalCompensation: false,
};

const DURATION_OPTIONS = [
  { value: "2", label: "2 weeks" },
  { value: "4", label: "4 weeks" },
];

const STATUS_ACTIONS: Array<{
  to: "DRAFT" | "LIVE" | "CLOSED" | "EXPIRED";
  label: string;
  className: string;
  confirm?: string;
  visibleFrom: JobDetail["status"][];
}> = [
  {
    to: "LIVE",
    label: "Set live",
    className: "bg-emerald-600 text-white hover:bg-emerald-700",
    confirm:
      "Set this job live? This bypasses the employer publish flow (payment, matching, notifications).",
    visibleFrom: ["DRAFT", "PENDING_PAYMENT", "CLOSED", "EXPIRED"],
  },
  {
    to: "CLOSED",
    label: "Close job",
    className: "bg-slate-900 text-white hover:bg-slate-700",
    visibleFrom: ["LIVE"],
  },
  {
    to: "EXPIRED",
    label: "Mark expired",
    className: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
    visibleFrom: ["LIVE"],
  },
  {
    to: "DRAFT",
    label: "Back to draft",
    className: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
    visibleFrom: ["CLOSED", "EXPIRED", "PENDING_PAYMENT"],
  },
];

function EditText({ label, value, onChange, textarea, rows, type }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  textarea?: boolean;
  rows?: number;
  type?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      {textarea ? (
        <textarea
          value={value}
          rows={rows ?? 4}
          onChange={(e) => onChange(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
        />
      ) : (
        <input
          type={type ?? "text"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
        />
      )}
    </label>
  );
}

function EditSelect({ label, value, onChange, options }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
      >
        <option value="">- Not set -</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function EditMultiSelect({ label, options, values, onToggle }: {
  label: string;
  options: Array<{ value: string; label: string }>;
  values: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 text-xs font-medium text-slate-600">
      {label}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = values.includes(o.value);
          return (
            <button
              type="button"
              key={o.value}
              onClick={() => onToggle(o.value)}
              className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition ${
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

export default function AdminJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm>(EMPTY_FORM);

  const seedForm = useCallback((j: JobDetail) => {
    setForm({
      title: j.title,
      description: j.description ?? "",
      keyResponsibilities: j.keyResponsibilities ?? "",
      minimumRequirements: j.minimumRequirements ?? "",
      jobRegion: j.jobRegion ?? "",
      workLocation: j.workLocation ?? "",
      employmentScope: j.employmentScope ?? "",
      employmentType: j.employmentType ?? "",
      requiredExperience: j.requiredExperience ?? "",
      adDuration: j.adDuration != null ? String(j.adDuration) : "",
      languagesRequired: parseMultiSelect(j.languagesRequired),
      leadOrigin: parseMultiSelect(j.leadOrigin),
      customerTypes: parseMultiSelect(j.customerTypes),
      baseSalary: j.baseSalary != null ? String(j.baseSalary) : "",
      averageTotalCompensation:
        j.averageTotalCompensation != null ? String(j.averageTotalCompensation) : "",
      maximumTotalCompensation:
        j.maximumTotalCompensation != null ? String(j.maximumTotalCompensation) : "",
      hideBaseSalary: j.hideBaseSalary,
      hideAverageTotalCompensation: j.hideAverageTotalCompensation,
    });
  }, []);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/jobs/${id}`, { cache: "no-store" });
    if (!res.ok) {
      setJob(null);
      setLoading(false);
      return;
    }
    const json = (await res.json()) as { job: JobDetail };
    setJob(json.job);
    seedForm(json.job);
    setLoading(false);
  }, [id, seedForm]);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = async (body: Record<string, unknown>, successMessage: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/jobs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error ?? "Update failed");
      }
      toast.success(successMessage);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const toggleMulti = (
    field: "languagesRequired" | "leadOrigin" | "customerTypes",
    value: string,
  ) =>
    setForm((f) => ({
      ...f,
      [field]: f[field].includes(value)
        ? f[field].filter((v) => v !== value)
        : [...f[field], value],
    }));

  const saveDetails = () => {
    if (form.title.trim().length < 2) {
      toast.error("Title must be at least 2 characters.");
      return;
    }
    const toInt = (s: string): number | null => {
      const t = s.trim();
      if (!t) return null;
      const n = Number(t);
      return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null;
    };
    void patch(
      {
        title: form.title.trim(),
        description: form.description.trim() || null,
        keyResponsibilities: form.keyResponsibilities.trim() || null,
        minimumRequirements: form.minimumRequirements.trim() || null,
        jobRegion: form.jobRegion || null,
        workLocation: form.workLocation.trim() || null,
        employmentScope: form.employmentScope || null,
        employmentType: form.employmentType || null,
        requiredExperience: form.requiredExperience || null,
        adDuration: form.adDuration ? Number(form.adDuration) : null,
        languagesRequired: form.languagesRequired.length
          ? serializeMultiSelect(form.languagesRequired)
          : null,
        leadOrigin: form.leadOrigin.length ? serializeMultiSelect(form.leadOrigin) : null,
        customerTypes: form.customerTypes.length
          ? serializeMultiSelect(form.customerTypes)
          : null,
        baseSalary: toInt(form.baseSalary),
        averageTotalCompensation: toInt(form.averageTotalCompensation),
        maximumTotalCompensation: toInt(form.maximumTotalCompensation),
        hideBaseSalary: form.hideBaseSalary,
        hideAverageTotalCompensation: form.hideAverageTotalCompensation,
      },
      "Job details saved.",
    ).then(() => setEditing(false));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  if (!job) {
    return <EmptyState message="Job not found." />;
  }

  return (
    <div>
      <PageHeader
        title={job.title}
        subtitle={`${job.employer.companyName ?? "-"} · created ${formatDate(job.createdAt)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={job.status} />
            {/* PRD §9.5 — message the employer about this specific job. */}
            <StartSupportButton
              jobId={job.id}
              recipientLabel={job.employer.companyName ?? "this employer"}
              label="Message employer"
            />
            {STATUS_ACTIONS.filter((a) => a.visibleFrom.includes(job.status)).map((a) => (
              <button
                key={a.to}
                type="button"
                disabled={saving}
                onClick={() => {
                  if (a.confirm && !window.confirm(a.confirm)) return;
                  void patch({ status: a.to }, `Job status set to ${a.to.toLowerCase()}.`);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${a.className}`}
              >
                {a.label}
              </button>
            ))}
            {!editing ? (
              <button
                type="button"
                onClick={() => {
                  seedForm(job);
                  setEditing(true);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Edit details
              </button>
            ) : null}
          </div>
        }
      />

      {editing ? (
        <div className="grid grid-cols-1 gap-4 p-6 xl:grid-cols-2">
          <div className="flex flex-wrap items-center justify-between gap-2 xl:col-span-2">
            <h2 className="text-sm font-semibold text-slate-900">Editing job details</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  seedForm(job);
                  setEditing(false);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveDetails}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>

          <DetailCard title="Job details">
            <div className="space-y-3">
              <EditText
                label="Title"
                value={form.title}
                onChange={(v) => setForm((f) => ({ ...f, title: v }))}
              />
              <EditText
                label="Description"
                textarea
                rows={5}
                value={form.description}
                onChange={(v) => setForm((f) => ({ ...f, description: v }))}
              />
              <EditText
                label="Key responsibilities"
                textarea
                rows={4}
                value={form.keyResponsibilities}
                onChange={(v) => setForm((f) => ({ ...f, keyResponsibilities: v }))}
              />
              <EditText
                label="Minimum requirements"
                textarea
                rows={4}
                value={form.minimumRequirements}
                onChange={(v) => setForm((f) => ({ ...f, minimumRequirements: v }))}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <EditSelect
                  label="Region"
                  value={form.jobRegion}
                  onChange={(v) => setForm((f) => ({ ...f, jobRegion: v }))}
                  options={JOB_REGION_OPTIONS}
                />
                <EditText
                  label="Work location"
                  value={form.workLocation}
                  onChange={(v) => setForm((f) => ({ ...f, workLocation: v }))}
                />
                <EditSelect
                  label="Employment scope"
                  value={form.employmentScope}
                  onChange={(v) => setForm((f) => ({ ...f, employmentScope: v }))}
                  options={EMPLOYMENT_SCOPE_OPTIONS}
                />
                <EditSelect
                  label="Employment type"
                  value={form.employmentType}
                  onChange={(v) => setForm((f) => ({ ...f, employmentType: v }))}
                  options={EMPLOYMENT_TYPE_OPTIONS}
                />
                <EditSelect
                  label="Required experience"
                  value={form.requiredExperience}
                  onChange={(v) => setForm((f) => ({ ...f, requiredExperience: v }))}
                  options={REQUIRED_EXPERIENCE_OPTIONS}
                />
                <EditSelect
                  label="Posting duration"
                  value={form.adDuration}
                  onChange={(v) => setForm((f) => ({ ...f, adDuration: v }))}
                  options={DURATION_OPTIONS}
                />
              </div>
              <EditMultiSelect
                label="Languages required"
                options={LANGUAGE_OPTIONS}
                values={form.languagesRequired}
                onToggle={(v) => toggleMulti("languagesRequired", v)}
              />
              <EditMultiSelect
                label="Lead origin"
                options={LEAD_ORIGIN_OPTIONS}
                values={form.leadOrigin}
                onToggle={(v) => toggleMulti("leadOrigin", v)}
              />
              <EditMultiSelect
                label="Customer types"
                options={CUSTOMER_TYPE_OPTIONS}
                values={form.customerTypes}
                onToggle={(v) => toggleMulti("customerTypes", v)}
              />
            </div>
          </DetailCard>

          <DetailCard title="Salary & compensation">
            <div className="space-y-3">
              <EditText
                label="Base salary"
                type="number"
                value={form.baseSalary}
                onChange={(v) => setForm((f) => ({ ...f, baseSalary: v }))}
              />
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={form.hideBaseSalary}
                  onChange={(e) => setForm((f) => ({ ...f, hideBaseSalary: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Hide base salary from candidates
              </label>
              <EditText
                label="Average total compensation"
                type="number"
                value={form.averageTotalCompensation}
                onChange={(v) => setForm((f) => ({ ...f, averageTotalCompensation: v }))}
              />
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={form.hideAverageTotalCompensation}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, hideAverageTotalCompensation: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Hide average total compensation from candidates
              </label>
              <EditText
                label="Maximum total compensation"
                type="number"
                value={form.maximumTotalCompensation}
                onChange={(v) => setForm((f) => ({ ...f, maximumTotalCompensation: v }))}
              />
            </div>
          </DetailCard>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 p-6 xl:grid-cols-2">
          <DetailCard title="Job details">
            {[
              ["Description", job.description],
              ["Key responsibilities", job.keyResponsibilities],
              ["Minimum requirements", job.minimumRequirements],
            ]
              .filter(([, text]) => text)
              .map(([label, text]) => (
                <div key={label} className="mb-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {label}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{text}</p>
                </div>
              ))}
            <dl className="divide-y divide-slate-50">
              <DetailRow label="Region">{job.jobRegion}</DetailRow>
              <DetailRow label="Work location">{job.workLocation}</DetailRow>
              <DetailRow label="Employment scope">{job.employmentScope}</DetailRow>
              <DetailRow label="Employment type">{job.employmentType}</DetailRow>
              <DetailRow label="Required experience">{job.requiredExperience}</DetailRow>
              <DetailRow label="Languages">{job.languagesRequired}</DetailRow>
              <DetailRow label="Lead origin">{job.leadOrigin}</DetailRow>
              <DetailRow label="Customer types">{job.customerTypes}</DetailRow>
              <DetailRow label="Posting duration">
                {job.adDuration ? `${job.adDuration} weeks` : "-"}
              </DetailRow>
              <DetailRow label="Published">{formatDate(job.publishedAt)}</DetailRow>
              <DetailRow label="Expires">{formatDate(job.expiresAt)}</DetailRow>
              <DetailRow label="Views">{job.viewsCount}</DetailRow>
              <DetailRow label="Matches">{job._count.matches}</DetailRow>
            </dl>
          </DetailCard>

          <div className="space-y-4">
            <DetailCard title="Salary">
              <dl className="divide-y divide-slate-50">
                <DetailRow label="Base salary">
                  {job.baseSalary?.toLocaleString() ?? "-"}
                  {job.hideBaseSalary ? " (hidden from candidates)" : ""}
                </DetailRow>
                <DetailRow label="Avg. total compensation">
                  {job.averageTotalCompensation?.toLocaleString() ?? "-"}
                  {job.hideAverageTotalCompensation ? " (hidden from candidates)" : ""}
                </DetailRow>
                <DetailRow label="Max. total compensation">
                  {job.maximumTotalCompensation?.toLocaleString()}
                </DetailRow>
              </dl>
            </DetailCard>

            <DetailCard title="Employer">
              <dl className="divide-y divide-slate-50">
                <DetailRow label="Company">
                  <Link
                    href={`/dashboard/admin/employers/${job.employer.user.id}`}
                    className="text-sky-600 underline hover:text-sky-800"
                  >
                    {job.employer.companyName ?? job.employer.user.fullName}
                  </Link>
                </DetailRow>
                <DetailRow label="Contact">{job.employer.contactName ?? job.employer.user.fullName}</DetailRow>
                <DetailRow label="Email">{job.employer.user.email}</DetailRow>
                <DetailRow label="Phone">{job.employer.user.phone}</DetailRow>
              </dl>
            </DetailCard>

            <DetailCard title={`Invited candidates (${job.invitations.length})`}>
              {job.invitations.length === 0 ? (
                <EmptyState message="No invites sent for this job." />
              ) : (
                <ul className="divide-y divide-slate-50">
                  {job.invitations.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between gap-3 py-2">
                      <Link
                        href={`/dashboard/admin/candidates/${inv.candidate.user.id}`}
                        className="truncate text-sm font-medium text-sky-600 underline hover:text-sky-800"
                      >
                        {inv.candidate.user.fullName}
                      </Link>
                      <p className="shrink-0 text-xs text-slate-400">{formatDate(inv.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </DetailCard>
          </div>

          <div className="xl:col-span-2">
            <DetailCard title={`Applications (${job.applications.length})`}>
              {job.applications.length === 0 ? (
                <EmptyState message="No applications received." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-100">
                    <thead>
                      <tr>
                        <Th>Candidate</Th>
                        <Th>Email</Th>
                        <Th>Pipeline stage</Th>
                        <Th>Applied</Th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {job.applications.map((a) => (
                        <tr
                          key={a.id}
                          onClick={() =>
                            router.push(`/dashboard/admin/candidates/${a.candidate.user.id}`)
                          }
                          className="cursor-pointer transition hover:bg-slate-50"
                        >
                          <Td className="font-medium text-slate-900">{a.candidate.user.fullName}</Td>
                          <Td>{a.candidate.user.email}</Td>
                          <Td>
                            <StatusBadge value={a.stage} />
                          </Td>
                          <Td>{formatDate(a.createdAt)}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </DetailCard>
          </div>

          <p className="text-xs text-slate-400 xl:col-span-2">
            <Link href="/dashboard/admin/jobs" className="underline hover:text-slate-600">
              ← Back to jobs
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
