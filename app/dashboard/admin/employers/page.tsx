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
import CreateAccountDialog from "../components/CreateAccountDialog";
import { useAdminList } from "../components/useAdminList";

type EmployerRow = {
  id: string;
  companyName: string | null;
  contactName: string | null;
  email: string;
  phone: string | null;
  createdAt: string;
  jobsCount: number;
  activeJobsCount: number;
  status: string;
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "ONBOARDING", label: "Draft / onboarding" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "BANNED", label: "Banned" },
  { value: "DELETED", label: "Deleted" },
];

const ACTIVE_JOBS_OPTIONS = [
  { value: "", label: "All" },
  { value: "yes", label: "Has active jobs" },
  { value: "no", label: "No active jobs" },
];

/** Commercial-state filters (PRD §3.1) plus the high-value cuts from §4. */
const COMMERCIAL_OPTIONS = [
  { value: "", label: "All employers" },
  { value: "PAYING_ACTIVE", label: "Paying — active" },
  { value: "PAYING_INACTIVE", label: "Paying — lapsed" },
  { value: "NOT_PAID", label: "Never paid" },
  { value: "CHECKOUT_STARTED", label: "Checkout started" },
  { value: "DRAFT_STUCK", label: "Draft stuck" },
  { value: "PUBLISH_BLOCKED", label: "Publish blocked" },
  { value: "HIGH_VALUE", label: "High value payer (8/12/15)" },
  { value: "VIP", label: "Tagged VIP" },
  { value: "PARTNER", label: "Tagged Partner" },
  { value: "HAS_DISCOUNT", label: "Has permanent discount" },
  { value: "HAS_CUSTOM_DEAL", label: "Has custom deal" },
];

function EmployersPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  // Deep-linked from the dashboard's employer KPI tiles.
  const [commercial, setCommercial] = useState(searchParams.get("commercial") ?? "");
  const [hasActiveJobs, setHasActiveJobs] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [purchasedFrom, setPurchasedFrom] = useState("");
  const [purchasedTo, setPurchasedTo] = useState("");

  const filters = useMemo(
    () => ({
      q,
      status,
      commercial,
      hasActiveJobs,
      createdFrom,
      createdTo,
      purchasedFrom,
      purchasedTo,
    }),
    [q, status, commercial, hasActiveJobs, createdFrom, createdTo, purchasedFrom, purchasedTo],
  );

  const { rows, loading, loadingMore, hasMore, loadMore, error, queryString } =
    useAdminList<EmployerRow>({
      endpoint: "/api/admin/employers",
      itemsKey: "employers",
      filters,
    });

  return (
    <div>
      <PageHeader
        title="Employers"
        subtitle="All employer accounts"
        actions={
          <>
            <CreateAccountDialog role="EMPLOYER" />
            <ExportButton href={`/api/admin/employers/export?${queryString}`} />
          </>
        }
      />
      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3 xl:grid-cols-7">
          <FilterInput
            label="Search"
            value={q}
            onChange={setQ}
            placeholder="Company, contact, email, phone…"
          />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          <FilterSelect
            label="Commercial"
            value={commercial}
            onChange={setCommercial}
            options={COMMERCIAL_OPTIONS}
          />
          <FilterSelect
            label="Active jobs"
            value={hasActiveJobs}
            onChange={setHasActiveJobs}
            options={ACTIVE_JOBS_OPTIONS}
          />
          <FilterInput label="Created from" type="date" value={createdFrom} onChange={setCreatedFrom} />
          <FilterInput label="Created to" type="date" value={createdTo} onChange={setCreatedTo} />
          <FilterInput
            label="Purchased from"
            type="date"
            value={purchasedFrom}
            onChange={setPurchasedFrom}
          />
          <FilterInput
            label="Purchased to"
            type="date"
            value={purchasedTo}
            onChange={setPurchasedTo}
          />
        </div>

        <ErrorBanner message={error} />

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState message="No employers match these filters." />
          ) : (
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <Th>Company</Th>
                  <Th>Contact</Th>
                  <Th>Email</Th>
                  <Th>Phone</Th>
                  <Th>Created</Th>
                  <Th>Jobs</Th>
                  <Th>Active</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/dashboard/admin/employers/${r.id}`)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <Td className="font-medium text-slate-900">{r.companyName ?? "—"}</Td>
                    <Td>{r.contactName ?? "—"}</Td>
                    <Td>{r.email}</Td>
                    <Td>{r.phone ?? "—"}</Td>
                    <Td>{formatDate(r.createdAt)}</Td>
                    <Td>{r.jobsCount}</Td>
                    <Td>{r.activeJobsCount}</Td>
                    <Td>
                      <StatusBadge value={r.status} />
                    </Td>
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

export default function AdminEmployersPage() {
  return (
    <Suspense>
      <EmployersPageInner />
    </Suspense>
  );
}
