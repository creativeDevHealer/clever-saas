"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import AccountStatusActions from "../../components/AccountStatusActions";
import ReasonDialog from "../../components/ReasonDialog";
import StartSupportButton from "../../components/StartSupportButton";
import ViewAsUserButton from "../../components/ViewAsUserButton";
import {
  DetailCard,
  DetailRow,
  EmptyState,
  PageHeader,
  StatusBadge,
  Td,
  Th,
  formatDate,
  formatDateTime,
} from "../../components/ui";

type CandidateDetail = {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  firstName: string | null;
  lastName: string | null;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "BANNED";
  statusReason: string | null;
  accountStatus: string;
  profileScore: number;
  createdAt: string;
  lastActiveAt: string | null;
  candidate: {
    onboardingCompleted: boolean;
    residenceCity: string | null;
    about: string | null;
    jobRegion: string | null;
    agentType: string | null;
    availability: string | null;
    employmentScope: string | null;
    employmentType: string | null;
    leadTypes: string | null;
    languages: string | null;
    baseSalaryExpectation: number | null;
    totalSalaryExpectation: number | null;
    resumeUrl: string | null;
    coverLetterUrl: string | null;
    introVideoUrl: string | null;
    salesCallRecordingUrl: string | null;
    otherFileUrl: string | null;
    assessmentStatus: string;
    assessmentCompletedAt: string | null;
    assessmentRetakeAvailableAt: string | null;
    databaseOptIn: boolean;
    employmentHistory: Array<{
      id: string;
      companyName: string;
      roleTitle: string;
      startMonth: number;
      startYear: number;
      endMonth: number | null;
      endYear: number | null;
      isCurrent: boolean;
    }>;
    applications: Array<{
      id: string;
      stage: string;
      createdAt: string;
      job: {
        id: string;
        title: string;
        status: string;
        employer: { companyName: string | null };
      };
    }>;
    invitations: Array<{
      id: string;
      createdAt: string;
      job: { id: string; title: string; employer: { companyName: string | null } };
    }>;
  } | null;
};

const FILE_LABELS: Array<[keyof NonNullable<CandidateDetail["candidate"]> & string, string]> = [
  ["resumeUrl", "Resume"],
  ["coverLetterUrl", "Cover letter"],
  ["introVideoUrl", "Intro video"],
  ["salesCallRecordingUrl", "Sales call recording"],
  ["otherFileUrl", "Other file"],
];

export default function AdminCandidateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<CandidateDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", phone: "", residenceCity: "" });

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/candidates/${id}`, { cache: "no-store" });
    if (!res.ok) {
      setData(null);
      setLoading(false);
      return;
    }
    const json = (await res.json()) as { candidate: CandidateDetail };
    setData(json.candidate);
    setForm({
      firstName: json.candidate.firstName ?? "",
      lastName: json.candidate.lastName ?? "",
      phone: json.candidate.phone ?? "",
      residenceCity: json.candidate.candidate?.residenceCity ?? "",
    });
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = async (body: Record<string, unknown>, successMessage: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/candidates/${id}`, {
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

  // Assessment resets and candidate-database include/exclude are both
  // auditable actions (PRD §11.1), so each needs an internal reason rather
  // than a bare confirm. The API rejects them without one.
  const [resetOpen, setResetOpen] = useState(false);
  const [dbToggleOpen, setDbToggleOpen] = useState(false);

  /** Send a PATCH carrying a reason; returns an error string on failure. */
  const patchWithReason = async (
    body: Record<string, unknown>,
    reason: string,
  ): Promise<string | void> => {
    const res = await fetch(`/api/admin/candidates/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, reason }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      return json?.error ?? "Update failed";
    }
    await load();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  if (!data) {
    return <EmptyState message="Candidate not found." />;
  }

  const profile = data.candidate;

  return (
    <div>
      <PageHeader
        title={data.fullName}
        subtitle={`Candidate · registered ${formatDate(data.createdAt)} · profile ${data.profileScore}%`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ViewAsUserButton
              userId={data.id}
              userLabel={data.fullName}
              destination="/dashboard/candidate"
            />
            <StartSupportButton userId={data.id} recipientLabel={data.fullName} />
            <AccountStatusActions
              userId={data.id}
              userLabel={data.fullName}
              status={data.status}
              accountStatus={data.accountStatus}
              statusReason={data.statusReason}
              onChanged={load}
            />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 p-6 xl:grid-cols-2">
        <DetailCard
          title="Personal & contact"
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
                        firstName: form.firstName.trim() || undefined,
                        lastName: form.lastName.trim() || undefined,
                        phone: form.phone.trim() || null,
                        ...(profile ? { residenceCity: form.residenceCity.trim() || null } : {}),
                      },
                      "Candidate details saved.",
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  ["firstName", "First name", true],
                  ["lastName", "Last name", true],
                  ["phone", "Phone", true],
                  ["residenceCity", "City of residence", Boolean(profile)],
                ] as const
              ).map(([key, label, enabled]) => (
                <label key={key} className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                  {label}
                  <input
                    value={form[key]}
                    disabled={!enabled}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800 outline-none focus:border-slate-500 disabled:bg-slate-50"
                  />
                </label>
              ))}
            </div>
          ) : (
            <dl className="divide-y divide-slate-50">
              <DetailRow label="First name">{data.firstName}</DetailRow>
              <DetailRow label="Last name">{data.lastName}</DetailRow>
              <DetailRow label="Email">{data.email}</DetailRow>
              <DetailRow label="Phone">{data.phone}</DetailRow>
              <DetailRow label="City">{profile?.residenceCity}</DetailRow>
              <DetailRow label="Last activity">{formatDateTime(data.lastActiveAt)}</DetailRow>
            </dl>
          )}
        </DetailCard>

        <DetailCard
          title="Assessment & database"
          actions={
            <button
              type="button"
              disabled={saving || !profile || profile.assessmentStatus === "NOT_STARTED"}
              onClick={() => setResetOpen(true)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Reset assessment
            </button>
          }
        >
          <dl className="divide-y divide-slate-50">
            <DetailRow label="Assessment">
              <StatusBadge value={profile?.assessmentStatus ?? "NOT_STARTED"} />
            </DetailRow>
            <DetailRow label="Completed at">
              {formatDateTime(profile?.assessmentCompletedAt)}
            </DetailRow>
            <DetailRow label="Retake available">
              {formatDateTime(profile?.assessmentRetakeAvailableAt)}
            </DetailRow>
            <DetailRow label="Candidate database">
              {profile ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setDbToggleOpen(true)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition disabled:opacity-60 ${
                    profile.databaseOptIn
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100"
                      : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-200"
                  }`}
                >
                  {profile.databaseOptIn ? "Included — click to exclude" : "Excluded — click to include"}
                </button>
              ) : (
                "—"
              )}
            </DetailRow>
          </dl>
        </DetailCard>

        <DetailCard title="Matching criteria">
          <dl className="divide-y divide-slate-50">
            <DetailRow label="Job region">{profile?.jobRegion}</DetailRow>
            <DetailRow label="Agent type">{profile?.agentType}</DetailRow>
            <DetailRow label="Availability">{profile?.availability}</DetailRow>
            <DetailRow label="Employment scope">{profile?.employmentScope}</DetailRow>
            <DetailRow label="Employment type">{profile?.employmentType}</DetailRow>
            <DetailRow label="Lead types">{profile?.leadTypes}</DetailRow>
            <DetailRow label="Languages">{profile?.languages}</DetailRow>
            <DetailRow label="Base salary expectation">
              {profile?.baseSalaryExpectation?.toLocaleString()}
            </DetailRow>
            <DetailRow label="Total salary expectation">
              {profile?.totalSalaryExpectation?.toLocaleString()}
            </DetailRow>
          </dl>
        </DetailCard>

        <DetailCard title="Files & media">
          <dl className="divide-y divide-slate-50">
            {FILE_LABELS.map(([key, label]) => {
              const url = profile?.[key] as string | null | undefined;
              return (
                <DetailRow key={key} label={label}>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-600 underline hover:text-sky-800"
                    >
                      Open
                    </a>
                  ) : (
                    "—"
                  )}
                </DetailRow>
              );
            })}
          </dl>
        </DetailCard>

        <DetailCard title={`Work experience (${profile?.employmentHistory.length ?? 0})`}>
          {!profile || profile.employmentHistory.length === 0 ? (
            <EmptyState message="No employment history." />
          ) : (
            <ul className="divide-y divide-slate-50">
              {profile.employmentHistory.map((h) => (
                <li key={h.id} className="py-2">
                  <p className="text-sm font-medium text-slate-800">
                    {h.roleTitle} · {h.companyName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {h.startMonth}/{h.startYear} —{" "}
                    {h.isCurrent ? "present" : h.endMonth && h.endYear ? `${h.endMonth}/${h.endYear}` : "—"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </DetailCard>

        <DetailCard title={`Invites received (${profile?.invitations.length ?? 0})`}>
          {!profile || profile.invitations.length === 0 ? (
            <EmptyState message="No invites received." />
          ) : (
            <ul className="divide-y divide-slate-50">
              {profile.invitations.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{inv.job.title}</p>
                    <p className="text-xs text-slate-500">{inv.job.employer.companyName ?? "—"}</p>
                  </div>
                  <p className="shrink-0 text-xs text-slate-400">{formatDate(inv.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </DetailCard>

        <div className="xl:col-span-2">
          <DetailCard title={`Applications (${profile?.applications.length ?? 0})`}>
            {!profile || profile.applications.length === 0 ? (
              <EmptyState message="No applications submitted." />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100">
                  <thead>
                    <tr>
                      <Th>Job</Th>
                      <Th>Company</Th>
                      <Th>Job status</Th>
                      <Th>Pipeline stage</Th>
                      <Th>Applied</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {profile.applications.map((a) => (
                      <tr
                        key={a.id}
                        onClick={() => router.push(`/dashboard/admin/jobs/${a.job.id}`)}
                        className="cursor-pointer transition hover:bg-slate-50"
                      >
                        <Td className="font-medium text-slate-900">{a.job.title}</Td>
                        <Td>{a.job.employer.companyName ?? "—"}</Td>
                        <Td>
                          <StatusBadge value={a.job.status} />
                        </Td>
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
          <Link href="/dashboard/admin/candidates" className="underline hover:text-slate-600">
            ← Back to candidates
          </Link>
        </p>
      </div>

      <ReasonDialog
        open={resetOpen}
        title="Reset sales assessment"
        description="The previous result is deleted and the candidate can retake immediately. The regular one-attempt-per-3-months rule applies again from their next attempt."
        confirmLabel="Reset assessment"
        danger
        onClose={() => setResetOpen(false)}
        onConfirm={(reason) => patchWithReason({ resetAssessment: true }, reason)}
      />

      <ReasonDialog
        open={dbToggleOpen}
        title={
          profile?.databaseOptIn
            ? "Exclude from candidate database"
            : "Include in candidate database"
        }
        description={
          profile?.databaseOptIn
            ? "The candidate stops appearing in employer database searches."
            : "The candidate becomes visible to employers with database access."
        }
        confirmLabel={profile?.databaseOptIn ? "Exclude" : "Include"}
        onClose={() => setDbToggleOpen(false)}
        onConfirm={(reason) =>
          patchWithReason({ databaseOptIn: !profile?.databaseOptIn }, reason)
        }
      />
    </div>
  );
}
