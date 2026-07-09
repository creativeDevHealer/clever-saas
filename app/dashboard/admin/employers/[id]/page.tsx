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
  formatDateTime,
} from "../../components/ui";

type EmployerDetail = {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  accountStatus: string;
  createdAt: string;
  lastActiveAt: string | null;
  employer: {
    onboardingCompleted: boolean;
    companyName: string | null;
    website: string | null;
    industry: string | null;
    companySize: string | null;
    companyDescription: string | null;
    contactName: string | null;
    businessIdType: string | null;
    businessIdValue: string | null;
    billingEmail: string | null;
    billingAddress: string | null;
    companyRegistrationStatus: string;
    subscription: {
      active: boolean;
      planType: string;
      expiresAt: string | null;
      tokensRemaining: number;
    } | null;
    postings: Array<{
      id: string;
      title: string;
      status: string;
      jobRegion: string | null;
      createdAt: string;
      publishedAt: string | null;
      expiresAt: string | null;
      _count: { applications: number; invitations: number };
    }>;
  } | null;
};

export default function AdminEmployerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<EmployerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    companyName: "",
    contactName: "",
    website: "",
    industry: "",
    fullName: "",
    phone: "",
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/employers/${id}`, { cache: "no-store" });
    if (!res.ok) {
      setData(null);
      setLoading(false);
      return;
    }
    const json = (await res.json()) as { employer: EmployerDetail };
    setData(json.employer);
    setForm({
      companyName: json.employer.employer?.companyName ?? "",
      contactName: json.employer.employer?.contactName ?? "",
      website: json.employer.employer?.website ?? "",
      industry: json.employer.employer?.industry ?? "",
      fullName: json.employer.fullName,
      phone: json.employer.phone ?? "",
    });
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = async (body: Record<string, unknown>, successMessage: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/employers/${id}`, {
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

  const setStatus = (status: "ACTIVE" | "INACTIVE" | "SUSPENDED") => {
    if (
      status === "SUSPENDED" &&
      !window.confirm("Suspend this employer? They will lose access to the platform immediately.")
    ) {
      return;
    }
    void patch({ status }, `Employer marked ${status.toLowerCase()}.`);
  };

  const saveEdits = () => {
    void patch(
      {
        fullName: form.fullName.trim() || undefined,
        phone: form.phone.trim() || null,
        ...(data?.employer
          ? {
              companyName: form.companyName.trim() || null,
              contactName: form.contactName.trim() || null,
              website: form.website.trim() || null,
              industry: form.industry.trim() || null,
            }
          : {}),
      },
      "Employer details saved.",
    ).then(() => setEditing(false));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  if (!data) {
    return <EmptyState message="Employer not found." />;
  }

  const profile = data.employer;

  return (
    <div>
      <PageHeader
        title={profile?.companyName ?? data.fullName}
        subtitle={`Employer · joined ${formatDate(data.createdAt)}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge value={data.accountStatus} />
            {data.status !== "ACTIVE" ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setStatus("ACTIVE")}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                Activate
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => setStatus("INACTIVE")}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Mark inactive
              </button>
            )}
            {data.status !== "SUSPENDED" ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setStatus("SUSPENDED")}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                Suspend
              </button>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 p-6 xl:grid-cols-2">
        <DetailCard
          title="Company & contact"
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
                  onClick={saveEdits}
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
                  ["companyName", "Company name", Boolean(profile)],
                  ["contactName", "Contact person", Boolean(profile)],
                  ["website", "Website", Boolean(profile)],
                  ["industry", "Industry", Boolean(profile)],
                  ["fullName", "Account holder name", true],
                  ["phone", "Phone", true],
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
              <DetailRow label="Company name">{profile?.companyName}</DetailRow>
              <DetailRow label="Contact person">{profile?.contactName ?? data.fullName}</DetailRow>
              <DetailRow label="Email">{data.email}</DetailRow>
              <DetailRow label="Phone">{data.phone}</DetailRow>
              <DetailRow label="Website">{profile?.website}</DetailRow>
              <DetailRow label="Industry">{profile?.industry}</DetailRow>
              <DetailRow label="Company size">{profile?.companySize}</DetailRow>
              <DetailRow label="Last activity">{formatDateTime(data.lastActiveAt)}</DetailRow>
            </dl>
          )}
        </DetailCard>

        <DetailCard title="Billing & registration">
          <dl className="divide-y divide-slate-50">
            <DetailRow label="Billing email">{profile?.billingEmail}</DetailRow>
            <DetailRow label="Billing address">{profile?.billingAddress}</DetailRow>
            <DetailRow label="Business ID">
              {profile?.businessIdValue
                ? `${profile.businessIdType ?? ""} ${profile.businessIdValue}`.trim()
                : "—"}
            </DetailRow>
            <DetailRow label="Registration status">
              <StatusBadge value={profile?.companyRegistrationStatus} />
            </DetailRow>
            <DetailRow label="DB subscription">
              {profile?.subscription
                ? `${profile.subscription.planType} · ${profile.subscription.active ? "active" : "inactive"}`
                : "None"}
            </DetailRow>
            <DetailRow label="Subscription expires">
              {formatDate(profile?.subscription?.expiresAt)}
            </DetailRow>
          </dl>
        </DetailCard>

        <div className="xl:col-span-2">
          <DetailCard title={`Jobs (${profile?.postings.length ?? 0})`}>
            {!profile || profile.postings.length === 0 ? (
              <EmptyState message="No jobs posted yet." />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100">
                  <thead>
                    <tr>
                      <Th>Title</Th>
                      <Th>Status</Th>
                      <Th>Region</Th>
                      <Th>Created</Th>
                      <Th>Published</Th>
                      <Th>Expires</Th>
                      <Th>Applications</Th>
                      <Th>Invites</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {profile.postings.map((job) => (
                      <tr
                        key={job.id}
                        onClick={() => router.push(`/dashboard/admin/jobs/${job.id}`)}
                        className="cursor-pointer transition hover:bg-slate-50"
                      >
                        <Td className="font-medium text-slate-900">{job.title}</Td>
                        <Td>
                          <StatusBadge value={job.status} />
                        </Td>
                        <Td>{job.jobRegion ?? "—"}</Td>
                        <Td>{formatDate(job.createdAt)}</Td>
                        <Td>{formatDate(job.publishedAt)}</Td>
                        <Td>{formatDate(job.expiresAt)}</Td>
                        <Td>{job._count.applications}</Td>
                        <Td>{job._count.invitations}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DetailCard>
        </div>

        <p className="text-xs text-slate-400 xl:col-span-2">
          <Link href="/dashboard/admin/employers" className="underline hover:text-slate-600">
            ← Back to employers
          </Link>
        </p>
      </div>
    </div>
  );
}
