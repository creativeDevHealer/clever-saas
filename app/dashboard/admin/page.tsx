"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { PageHeader } from "./components/ui";

type Metrics = {
  totalEmployers: number;
  totalCandidates: number;
  totalJobs: number;
  jobs: Record<"DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED", number>;
  candidatesWithCompletedProfiles: number;
  candidatesWithCompletedAssessment: number;
};

function StatTile({ label, value, href, hint }: {
  label: string;
  value: number;
  href: string;
  hint?: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-sm"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-slate-900">{value.toLocaleString()}</p>
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </Link>
  );
}

export default function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/admin/metrics", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
      .then((data: Metrics) => setMetrics(data))
      .catch(() => setError(true));
  }, []);

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Marketplace overview" />
      <div className="p-6">
        {error ? (
          <p className="text-sm text-rose-600">Failed to load metrics.</p>
        ) : !metrics ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label="Total employers"
              value={metrics.totalEmployers}
              href="/dashboard/admin/employers"
            />
            <StatTile
              label="Total candidates"
              value={metrics.totalCandidates}
              href="/dashboard/admin/candidates"
            />
            <StatTile
              label="Active jobs"
              value={metrics.jobs.LIVE}
              href="/dashboard/admin/jobs?status=LIVE"
              hint={`${metrics.totalJobs.toLocaleString()} jobs in total`}
            />
            <StatTile
              label="Draft jobs"
              value={metrics.jobs.DRAFT + metrics.jobs.PENDING_PAYMENT}
              href="/dashboard/admin/jobs?status=DRAFT"
              hint={`incl. ${metrics.jobs.PENDING_PAYMENT.toLocaleString()} pending payment`}
            />
            <StatTile
              label="Closed / expired jobs"
              value={metrics.jobs.CLOSED + metrics.jobs.EXPIRED}
              href="/dashboard/admin/jobs?status=CLOSED"
              hint={`${metrics.jobs.CLOSED.toLocaleString()} closed · ${metrics.jobs.EXPIRED.toLocaleString()} expired`}
            />
            <StatTile
              label="Completed profiles"
              value={metrics.candidatesWithCompletedProfiles}
              href="/dashboard/admin/candidates?profileComplete=yes"
            />
            <StatTile
              label="Completed assessments"
              value={metrics.candidatesWithCompletedAssessment}
              href="/dashboard/admin/candidates?assessment=yes"
            />
          </div>
        )}
      </div>
    </div>
  );
}
