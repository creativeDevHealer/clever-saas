"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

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

export default function AdminJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ title: "", description: "" });

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/jobs/${id}`, { cache: "no-store" });
    if (!res.ok) {
      setJob(null);
      setLoading(false);
      return;
    }
    const json = (await res.json()) as { job: JobDetail };
    setJob(json.job);
    setForm({ title: json.job.title, description: json.job.description ?? "" });
    setLoading(false);
  }, [id]);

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
        subtitle={`${job.employer.companyName ?? "—"} · created ${formatDate(job.createdAt)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={job.status} />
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
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 p-6 xl:grid-cols-2">
        <DetailCard
          title="Job details"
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
                  onClick={() => {
                    void patch(
                      {
                        title: form.title.trim() || undefined,
                        description: form.description.trim() || null,
                      },
                      "Job details saved.",
                    ).then(() => setEditing(false));
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60"
                >
                  Save
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                Edit
              </button>
            )
          }
        >
          {editing ? (
            <div className="space-y-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Title
                <input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Description
                <textarea
                  value={form.description}
                  rows={6}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-slate-500"
                />
              </label>
            </div>
          ) : (
            <>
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
                {job.adDuration ? `${job.adDuration} weeks` : "—"}
              </DetailRow>
              <DetailRow label="Published">{formatDate(job.publishedAt)}</DetailRow>
              <DetailRow label="Expires">{formatDate(job.expiresAt)}</DetailRow>
              <DetailRow label="Views">{job.viewsCount}</DetailRow>
              <DetailRow label="Matches">{job._count.matches}</DetailRow>
            </dl>
            </>
          )}
        </DetailCard>

        <div className="space-y-4">
          <DetailCard title="Salary">
            <dl className="divide-y divide-slate-50">
              <DetailRow label="Base salary">
                {job.baseSalary?.toLocaleString() ?? "—"}
                {job.hideBaseSalary ? " (hidden from candidates)" : ""}
              </DetailRow>
              <DetailRow label="Avg. total compensation">
                {job.averageTotalCompensation?.toLocaleString() ?? "—"}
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
    </div>
  );
}
