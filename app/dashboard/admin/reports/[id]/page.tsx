"use client";

/**
 * Report detail (PRD §8.1): change status, add internal notes, open the
 * reporter and the target, suspend or ban the reported account.
 */

import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import ModerationDialog, { type ModerationAction } from "../../components/ModerationDialog";
import {
  Button,
  DetailCard,
  DetailRow,
  ErrorBanner,
  Field,
  PageHeader,
  Select,
  StatusBadge,
  TextArea,
  formatDateTime,
} from "../../components/ui";

type ReportDetail = {
  id: string;
  status: string;
  reason: string;
  details: string | null;
  internalNotes: string | null;
  createdAt: string;
  handledAt: string | null;
  handledBy: string | null;
  reporterName: string;
  reporterEmail: string;
  reporterType: string | null;
  reporterHref: string | null;
  targetType: string;
  targetLabel: string;
  targetHref: string | null;
  targetUserId: string | null;
  targetUserStatus: string | null;
  targetUserStatusReason: string | null;
};

const STATUS_OPTIONS = [
  { value: "NEW", label: "New" },
  { value: "IN_REVIEW", label: "In review" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "DISMISSED", label: "Dismissed" },
];

export default function AdminReportDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [data, setData] = useState<ReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [moderation, setModeration] = useState<ModerationAction | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/admin/reports/${id}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
      .then((payload) => {
        setData(payload.report);
        setNotes(payload.report.internalNotes ?? "");
        setError(null);
      })
      .catch(() => setError("Could not load this report."))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(load, [load]);

  const patch = async (body: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        setError(payload.error ?? "Could not save.");
        return;
      }
      load();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6">
        <ErrorBanner message={error ?? "Report not found."} />
      </div>
    );
  }

  const blocked = data.targetUserStatus === "SUSPENDED" || data.targetUserStatus === "BANNED";

  return (
    <div>
      <PageHeader
        title="Report"
        subtitle={`${data.targetType.toLowerCase()} reported by ${data.reporterName}`}
        actions={
          <Button onClick={() => router.push("/dashboard/admin/reports")}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to inbox
          </Button>
        }
      />

      <div className="grid gap-4 p-6 lg:grid-cols-2">
        <ErrorBanner message={error} />

        <DetailCard title="Report">
          <dl>
            <DetailRow label="Status">
              <StatusBadge value={data.status} />
            </DetailRow>
            <DetailRow label="Reported at">{formatDateTime(data.createdAt)}</DetailRow>
            <DetailRow label="Reason">{data.reason}</DetailRow>
            <DetailRow label="Note">{data.details ?? "-"}</DetailRow>
            <DetailRow label="Handled">
              {data.handledAt ? `${formatDateTime(data.handledAt)} · ${data.handledBy ?? ""}` : "-"}
            </DetailRow>
          </dl>
        </DetailCard>

        <DetailCard title="People">
          <dl>
            <DetailRow label="Reporter">
              {data.reporterHref ? (
                <Link href={data.reporterHref} className="underline-offset-2 hover:underline">
                  {data.reporterName}
                </Link>
              ) : (
                data.reporterName
              )}
            </DetailRow>
            <DetailRow label="Reporter type">{data.reporterType ?? "-"}</DetailRow>
            <DetailRow label="Reported">
              {data.targetHref ? (
                <Link href={data.targetHref} className="underline-offset-2 hover:underline">
                  {data.targetLabel}
                </Link>
              ) : (
                data.targetLabel
              )}
            </DetailRow>
            <DetailRow label="Account status">
              {data.targetUserStatus ? <StatusBadge value={data.targetUserStatus} /> : "-"}
            </DetailRow>
            {data.targetUserStatusReason ? (
              <DetailRow label="Block reason">{data.targetUserStatusReason}</DetailRow>
            ) : null}
          </dl>
        </DetailCard>

        <DetailCard title="Triage">
          <div className="space-y-3">
            <Field label="Status">
              <Select
                value={data.status}
                onChange={(value) => patch({ status: value })}
                options={STATUS_OPTIONS}
              />
            </Field>
            <Field label="Internal notes" hint="Admin-only. Never shown to the reporter.">
              <TextArea value={notes} onChange={setNotes} rows={4} />
            </Field>
            <Button
              variant="primary"
              onClick={() => patch({ internalNotes: notes.trim() || null })}
              loading={saving}
            >
              Save notes
            </Button>
          </div>
        </DetailCard>

        <DetailCard title="Actions on the reported account">
          {data.targetUserId ? (
            <div className="flex flex-wrap gap-2">
              {!blocked ? (
                <>
                  <Button variant="danger" onClick={() => setModeration("SUSPENDED")}>
                    Suspend
                  </Button>
                  <Button variant="danger" onClick={() => setModeration("BANNED")}>
                    Ban permanently
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="primary" onClick={() => setModeration("ACTIVE")}>
                    Restore access
                  </Button>
                  {data.targetUserStatus === "SUSPENDED" ? (
                    <Button variant="danger" onClick={() => setModeration("BANNED")}>
                      Escalate to ban
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              This report targets a job, not an account. Change the job&rsquo;s status from its
              detail page instead.
            </p>
          )}
        </DetailCard>
      </div>

      {data.targetUserId && moderation ? (
        <ModerationDialog
          open
          action={moderation}
          userId={data.targetUserId}
          userLabel={data.targetLabel}
          onClose={() => setModeration(null)}
          onDone={load}
        />
      ) : null}
    </div>
  );
}
