"use client";

import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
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
  formatDate,
} from "../components/ui";
import CreateJobDialog from "../components/CreateJobDialog";
import { useAdminList } from "../components/useAdminList";

type JobRow = {
  id: string;
  title: string;
  companyName: string | null;
  status: string;
  adDuration: number | null;
  region: string | null;
  createdAt: string;
  publishedAt: string | null;
  expiresAt: string | null;
  applicationsCount: number;
  invitesCount: number;
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "PENDING_PAYMENT", label: "Pending payment" },
  { value: "LIVE", label: "Active (live)" },
  { value: "CLOSED", label: "Closed" },
  { value: "EXPIRED", label: "Expired" },
];

const DURATION_OPTIONS = [
  { value: "", label: "All durations" },
  { value: "2", label: "2 weeks" },
  { value: "4", label: "1 month" },
];

function JobsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [region, setRegion] = useState("");
  const [duration, setDuration] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [publishedFrom, setPublishedFrom] = useState("");
  const [publishedTo, setPublishedTo] = useState("");

  const filters = useMemo(
    () => ({
      q,
      company,
      status,
      region,
      duration,
      createdFrom,
      createdTo,
      publishedFrom,
      publishedTo,
    }),
    [q, company, status, region, duration, createdFrom, createdTo, publishedFrom, publishedTo],
  );

  const { rows, loading, loadingMore, hasMore, loadMore, error, queryString } =
    useAdminList<JobRow>({
      endpoint: "/api/admin/jobs",
      itemsKey: "jobs",
      filters,
    });

  return (
    <div>
      <PageHeader
        title="Jobs / Ads"
        subtitle="All job postings in the marketplace"
        actions={
          <>
            <CreateJobDialog />
            <ExportButton href={`/api/admin/jobs/export?${queryString}`} />
          </>
        }
      />
      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3 xl:grid-cols-5">
          <FilterInput label="Job title" value={q} onChange={setQ} placeholder="Search title…" />
          <FilterInput label="Company" value={company} onChange={setCompany} placeholder="Company name…" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          <FilterInput label="Region" value={region} onChange={setRegion} placeholder="Region…" />
          <FilterSelect label="Duration" value={duration} onChange={setDuration} options={DURATION_OPTIONS} />
          <FilterInput label="Created from" type="date" value={createdFrom} onChange={setCreatedFrom} />
          <FilterInput label="Created to" type="date" value={createdTo} onChange={setCreatedTo} />
          <FilterInput label="Published from" type="date" value={publishedFrom} onChange={setPublishedFrom} />
          <FilterInput label="Published to" type="date" value={publishedTo} onChange={setPublishedTo} />
        </div>

        <ErrorBanner message={error} />

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState message="No jobs match these filters." />
          ) : (
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <Th>Title</Th>
                  <Th>Company</Th>
                  <Th>Status</Th>
                  <Th>Duration</Th>
                  <Th>Region</Th>
                  <Th>Created</Th>
                  <Th>Published</Th>
                  <Th>Expires</Th>
                  <Th>Applications</Th>
                  <Th>Invites</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/dashboard/admin/jobs/${r.id}`)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <Td className="font-medium text-slate-900">{r.title}</Td>
                    <Td>{r.companyName ?? "-"}</Td>
                    <Td>
                      <StatusBadge value={r.status} />
                    </Td>
                    <Td>{r.adDuration ? `${r.adDuration} wk` : "-"}</Td>
                    <Td>{r.region ?? "-"}</Td>
                    <Td>{formatDate(r.createdAt)}</Td>
                    <Td>{formatDate(r.publishedAt)}</Td>
                    <Td>{formatDate(r.expiresAt)}</Td>
                    <Td>{r.applicationsCount}</Td>
                    <Td>{r.invitesCount}</Td>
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

export default function AdminJobsPage() {
  return (
    <Suspense>
      <JobsPageInner />
    </Suspense>
  );
}
