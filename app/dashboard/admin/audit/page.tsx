"use client";

/**
 * Audit trail (PRD §11). Read-only by design — there is no edit or delete
 * affordance anywhere on this screen, because an audit log an admin can
 * rewrite is not an audit log.
 */

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";

import LoadMoreButton from "../../components/LoadMoreButton";
import { ADMIN_AUDIT_ACTIONS, ADMIN_AUDIT_TARGET_TYPES } from "@/lib/admin-audit-constants";
import {
  EmptyState,
  ErrorBanner,
  ExportButton,
  FilterInput,
  FilterSelect,
  JsonPreview,
  PageHeader,
  Td,
  Th,
  formatDateTime,
} from "../components/ui";
import { useAdminList } from "../components/useAdminList";

type AuditRow = {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string | null;
  reason: string | null;
  beforeValue: unknown;
  afterValue: unknown;
  createdAt: string;
  adminId: string;
  adminName: string;
  adminEmail: string;
};

type AdminOption = { id: string; fullName: string; email: string };

const ACTION_OPTIONS = [
  { value: "", label: "All actions" },
  ...Object.entries(ADMIN_AUDIT_ACTIONS).map(([value, label]) => ({ value, label })),
];

const TARGET_TYPE_OPTIONS = [
  { value: "", label: "All target types" },
  ...ADMIN_AUDIT_TARGET_TYPES.map((t) => ({ value: t, label: t.replaceAll("_", " ") })),
];

/**
 * Deep-link an audit row back to the record it describes, so an entry is
 * one click from the account it affected (PRD §11.2 "related record link").
 */
function targetHref(row: AuditRow): string | null {
  switch (row.targetType) {
    case "EMPLOYER":
      return `/dashboard/admin/employers/${row.targetId}`;
    case "CANDIDATE":
      return `/dashboard/admin/candidates/${row.targetId}`;
    case "JOB":
      return `/dashboard/admin/jobs/${row.targetId}`;
    case "COUPON":
      return `/dashboard/admin/coupons`;
    case "CUSTOM_DEAL":
      return `/dashboard/admin/deals`;
    case "REPORT":
      return `/dashboard/admin/reports/${row.targetId}`;
    // USER covers both roles and we can't tell which from the log alone,
    // so it stays unlinked rather than guessing wrong.
    default:
      return null;
  }
}

function AuditPageInner() {
  const [q, setQ] = useState("");
  const [adminId, setAdminId] = useState("");
  const [action, setAction] = useState("");
  const [targetType, setTargetType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filters = useMemo(
    () => ({ q, adminId, action, targetType, from, to }),
    [q, adminId, action, targetType, from, to],
  );

  const { rows, loading, loadingMore, hasMore, loadMore, error, meta, queryString } =
    useAdminList<AuditRow>({
      endpoint: "/api/admin/audit",
      itemsKey: "entries",
      filters,
    });

  // The admin dropdown only arrives with page 1, and the hook leaves `meta`
  // untouched on "load more", so this stays populated as pages accumulate.
  const adminOptions = (meta.admins as AdminOption[] | undefined) ?? [];

  return (
    <div>
      <PageHeader
        title="Audit trail"
        subtitle="Every sensitive and financial admin action"
        actions={<ExportButton href={`/api/admin/audit/export?${queryString}`} />}
      />
      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3 xl:grid-cols-6">
          <FilterInput
            label="Search"
            value={q}
            onChange={setQ}
            placeholder="Target name, ID or reason…"
          />
          <FilterSelect
            label="Admin"
            value={adminId}
            onChange={setAdminId}
            options={[
              { value: "", label: "All admins" },
              ...adminOptions.map((a) => ({ value: a.id, label: a.fullName || a.email })),
            ]}
          />
          <FilterSelect label="Action" value={action} onChange={setAction} options={ACTION_OPTIONS} />
          <FilterSelect
            label="Target type"
            value={targetType}
            onChange={setTargetType}
            options={TARGET_TYPE_OPTIONS}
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
            <EmptyState message="No audit entries match these filters." />
          ) : (
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50">
                <tr>
                  <Th>When</Th>
                  <Th>Admin</Th>
                  <Th>Action</Th>
                  <Th>Target</Th>
                  <Th>Before</Th>
                  <Th>After</Th>
                  <Th>Reason</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const href = targetHref(r);
                  return (
                    <tr key={r.id} className="align-top">
                      <Td>{formatDateTime(r.createdAt)}</Td>
                      <Td>{r.adminName || r.adminEmail}</Td>
                      <Td className="font-medium text-slate-900">
                        {ADMIN_AUDIT_ACTIONS[r.action as keyof typeof ADMIN_AUDIT_ACTIONS] ??
                          r.action.replaceAll("_", " ")}
                      </Td>
                      <Td>
                        <span className="text-[11px] uppercase tracking-wide text-slate-400">
                          {r.targetType.replaceAll("_", " ")}
                        </span>
                        <br />
                        {href ? (
                          <Link href={href} className="text-slate-900 underline-offset-2 hover:underline">
                            {r.targetLabel ?? r.targetId}
                          </Link>
                        ) : (
                          (r.targetLabel ?? r.targetId)
                        )}
                      </Td>
                      <Td className="whitespace-normal">
                        <JsonPreview value={r.beforeValue} />
                      </Td>
                      <Td className="whitespace-normal">
                        <JsonPreview value={r.afterValue} />
                      </Td>
                      <Td className="max-w-xs whitespace-normal text-slate-600">
                        {r.reason ?? "—"}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <LoadMoreButton onClick={loadMore} loading={loadingMore} hasMore={hasMore && !loading} />
      </div>
    </div>
  );
}

export default function AdminAuditPage() {
  return (
    <Suspense>
      <AuditPageInner />
    </Suspense>
  );
}
