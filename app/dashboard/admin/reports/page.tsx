"use client";

/** Reports inbox (PRD §8) — central queue for candidate/employer/job reports. */

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

import LoadMoreButton from "../../components/LoadMoreButton";
import {
  EmptyState,
  ErrorBanner,
  ExportButton,
  FilterInput,
  FilterSelect,
  PageHeader,
  StatusBadge,
  Td,
  Th,
  formatDateTime,
} from "../components/ui";
import { useAdminList } from "../components/useAdminList";

type ReportRow = {
  id: string;
  status: string;
  reason: string;
  details: string | null;
  createdAt: string;
  reporterName: string;
  reporterType: string | null;
  targetType: string;
  targetLabel: string;
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "NEW", label: "New" },
  { value: "IN_REVIEW", label: "In review" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "DISMISSED", label: "Dismissed" },
];

const TARGET_TYPE_OPTIONS = [
  { value: "", label: "All targets" },
  { value: "CANDIDATE", label: "Candidate" },
  { value: "EMPLOYER", label: "Employer" },
  { value: "JOB", label: "Job" },
];

const REPORTER_TYPE_OPTIONS = [
  { value: "", label: "All reporters" },
  { value: "CANDIDATE", label: "Candidate" },
  { value: "EMPLOYER", label: "Employer" },
];

function ReportsPageInner() {
  const router = useRouter();

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [targetType, setTargetType] = useState("");
  const [reporterType, setReporterType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filters = useMemo(
    () => ({ q, status, targetType, reporterType, from, to }),
    [q, status, targetType, reporterType, from, to],
  );

  const { rows, loading, loadingMore, hasMore, loadMore, error, queryString } =
    useAdminList<ReportRow>({
      endpoint: "/api/admin/reports",
      itemsKey: "reports",
      filters,
    });

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Trust &amp; safety queue"
        actions={<ExportButton href={`/api/admin/reports/export?${queryString}`} />}
      />
      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3 xl:grid-cols-6">
          <FilterInput label="Search" value={q} onChange={setQ} placeholder="Reason, name, job…" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          <FilterSelect
            label="Target type"
            value={targetType}
            onChange={setTargetType}
            options={TARGET_TYPE_OPTIONS}
          />
          <FilterSelect
            label="Reporter type"
            value={reporterType}
            onChange={setReporterType}
            options={REPORTER_TYPE_OPTIONS}
          />
          <FilterInput label="From" type="date" value={from} onChange={setFrom} />
          <FilterInput label="To" type="date" value={to} onChange={setTo} />
        </div>

        <ErrorBanner message={error} />

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState message="No reports match these filters." />
          ) : (
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <Th>Reported</Th>
                  <Th>Status</Th>
                  <Th>Reporter</Th>
                  <Th>Target</Th>
                  <Th>Reason</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/dashboard/admin/reports/${r.id}`)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <Td>{formatDateTime(r.createdAt)}</Td>
                    <Td>
                      <StatusBadge value={r.status} />
                    </Td>
                    <Td>
                      {r.reporterName}
                      <span className="ml-1 text-[11px] uppercase tracking-wide text-slate-400">
                        {r.reporterType ?? ""}
                      </span>
                    </Td>
                    <Td className="font-medium text-slate-900">
                      <span className="mr-1 text-[11px] uppercase tracking-wide text-slate-400">
                        {r.targetType}
                      </span>
                      {r.targetLabel}
                    </Td>
                    <Td className="max-w-xs truncate">{r.reason}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <LoadMoreButton onClick={loadMore} loading={loadingMore} hasMore={hasMore && !loading} />
      </div>
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense>
      <ReportsPageInner />
    </Suspense>
  );
}
