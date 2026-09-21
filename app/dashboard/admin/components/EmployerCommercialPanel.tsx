"use client";

/**
 * Commercial panel on the employer detail page (PRD §3, §4.3).
 *
 * Grant free postings, extend a job's validity, set or remove the
 * standing discount, and tag the account. Every one of these is a
 * financially-significant action, so each opens a dialog that requires an
 * internal reason before it will submit — the API enforces the same rule.
 */

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import ReasonDialog from "./ReasonDialog";
import {
  Button,
  DetailCard,
  DetailRow,
  EmptyState,
  ErrorBanner,
  Field,
  Select,
  StatusBadge,
  Td,
  TextArea,
  TextInput,
  Th,
  formatDate,
  formatIls,
} from "./ui";

type Commercial = {
  companyName: string | null;
  tags: string[];
  internalNotes: string | null;
  balance: {
    tokensRemaining: number;
    twoWeekOneTime: number;
    twoWeekMonthly: number;
    fourWeekOneTime: number;
    fourWeekMonthly: number;
  };
  databaseSubscription: { active: boolean; expiresAt: string | null } | null;
  adSubscription: {
    packageCode: string;
    adsPerCycle: number;
    adDurationWeeks: number;
    priceAgorot: number;
    active: boolean;
    nextRenewalAt: string | null;
  } | null;
  discounts: Array<{
    id: string;
    discountPercent: number;
    startsAt: string;
    endsAt: string | null;
    active: boolean;
    reason: string;
    createdAt: string;
    createdByName: string;
  }>;
  customDeals: Array<{
    id: string;
    type: string;
    status: string;
    postings: number;
    durationWeeks: number;
    priceIls: number;
    expiresAt: string | null;
    createdAt: string;
  }>;
  freePostingGrants: Array<{
    id: string;
    quantity: number;
    durationWeeks: number;
    reason: string;
    createdAt: string;
    createdByName: string;
  }>;
  orders: Array<{
    id: string;
    orderType: string;
    packageCode: string;
    status: string;
    amountAgorot: number;
    originalAmountAgorot: number | null;
    discountPercent: number | null;
    couponCode: string | null;
    createdAt: string;
    completedAt: string | null;
  }>;
  extendableJobs: Array<{
    id: string;
    title: string;
    status: string;
    expiresAt: string | null;
    adDuration: number | null;
  }>;
};

const DURATION_OPTIONS = [
  { value: "2", label: "2 weeks" },
  { value: "4", label: "1 month" },
];

type DialogKind = "grant" | "extend" | "discount" | "removeDiscount" | null;

export default function EmployerCommercialPanel({ employerUserId }: { employerUserId: string }) {
  const [data, setData] = useState<Commercial | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);

  // Dialog field state. Kept at panel level so the reason dialog stays a
  // dumb wrapper and each action can render its own extra fields.
  const [quantity, setQuantity] = useState("1");
  const [grantDuration, setGrantDuration] = useState("2");
  const [jobId, setJobId] = useState("");
  const [extendDays, setExtendDays] = useState("14");
  const [percent, setPercent] = useState("10");
  const [discountEndsAt, setDiscountEndsAt] = useState("");

  const [tags, setTags] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [savingTags, setSavingTags] = useState(false);

  // `loading` starts true and is only ever cleared, so a refresh after a
  // mutation updates the panel in place rather than flashing a spinner —
  // the dialog that triggered it already shows its own progress.
  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/employers/${employerUserId}/commercial`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("failed");
      const payload: Commercial = await res.json();
      setData(payload);
      setTags(payload.tags);
      setNotes(payload.internalNotes ?? "");
      setError(null);
    } catch {
      setError("Could not load commercial details for this employer.");
    } finally {
      setLoading(false);
    }
  }, [employerUserId]);

  useEffect(() => {
    void load();
  }, [load]);

  const post = async (body: Record<string, unknown>): Promise<string | void> => {
    const res = await fetch(`/api/admin/employers/${employerUserId}/commercial`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      return payload.error ?? "Could not complete this action.";
    }
    setDialog(null);
    await load();
  };

  const saveTags = async () => {
    setSavingTags(true);
    const result = await post({
      action: "setTags",
      tags,
      internalNotes: notes.trim() || null,
    });
    if (typeof result === "string") setError(result);
    setSavingTags(false);
  };

  if (loading && !data) {
    return (
      <DetailCard title="Commercial">
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-hidden />
        </div>
      </DetailCard>
    );
  }

  if (!data) {
    return (
      <DetailCard title="Commercial">
        <ErrorBanner message={error ?? "No commercial data."} />
      </DetailCard>
    );
  }

  const activeDiscount = data.discounts.find((d) => d.active) ?? null;
  const selectedJob = data.extendableJobs.find((j) => j.id === jobId) ?? null;

  return (
    <>
      <DetailCard
        title="Posting balance & commercial actions"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setDialog("grant")}>Grant free postings</Button>
            <Button
              onClick={() => {
                setJobId(data.extendableJobs[0]?.id ?? "");
                setDialog("extend");
              }}
              disabled={data.extendableJobs.length === 0}
            >
              Extend validity
            </Button>
            {activeDiscount ? (
              <Button variant="danger" onClick={() => setDialog("removeDiscount")}>
                Remove discount
              </Button>
            ) : null}
            <Button variant="primary" onClick={() => setDialog("discount")}>
              {activeDiscount ? "Change discount" : "Set discount"}
            </Button>
          </div>
        }
      >
        <ErrorBanner message={error} />
        <dl className="divide-y divide-slate-50">
          <DetailRow label="Credits remaining">{data.balance.tokensRemaining}</DetailRow>
          <DetailRow label="2-week credits">
            {data.balance.twoWeekOneTime} one-time · {data.balance.twoWeekMonthly} monthly
          </DetailRow>
          <DetailRow label="1-month credits">
            {data.balance.fourWeekOneTime} one-time · {data.balance.fourWeekMonthly} monthly
          </DetailRow>
          <DetailRow label="Permanent discount">
            {activeDiscount ? (
              <>
                {activeDiscount.discountPercent}%
                <span className="ml-1 text-xs text-slate-400">
                  from {formatDate(activeDiscount.startsAt)}
                  {activeDiscount.endsAt ? ` to ${formatDate(activeDiscount.endsAt)}` : ""}
                </span>
              </>
            ) : (
              "None"
            )}
          </DetailRow>
          <DetailRow label="Ad subscription">
            {data.adSubscription ? (
              <>
                {data.adSubscription.adsPerCycle}/month ·{" "}
                {formatIls(data.adSubscription.priceAgorot / 100)}
                <StatusBadge value={data.adSubscription.active ? "ACTIVE" : "INACTIVE"} />
              </>
            ) : (
              "None"
            )}
          </DetailRow>
          <DetailRow label="Candidate database">
            {data.databaseSubscription?.active ? (
              <>
                <StatusBadge value="ACTIVE" />
                <span className="ml-1 text-xs text-slate-400">
                  until {formatDate(data.databaseSubscription.expiresAt)}
                </span>
              </>
            ) : (
              "No access"
            )}
          </DetailRow>
        </dl>
      </DetailCard>

      <DetailCard title="Account management">
        <div className="space-y-3">
          <Field label="Tags" hint="Relationship labels used by the employer filters.">
            <div className="flex gap-2">
              {(["VIP", "PARTNER"] as const).map((tag) => {
                const on = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setTags((prev) =>
                        prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
                      )
                    }
                    className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition ${
                      on
                        ? "bg-violet-50 text-violet-700 ring-violet-200"
                        : "bg-white text-slate-500 ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Internal notes" hint="Admin-only. Never shown to the employer.">
            <TextArea value={notes} onChange={setNotes} rows={3} />
          </Field>
          <Button variant="primary" onClick={saveTags} loading={savingTags}>
            Save
          </Button>
        </div>
      </DetailCard>

      {data.freePostingGrants.length > 0 ? (
        <DetailCard title="Free posting grants">
          <table className="min-w-full divide-y divide-slate-100">
            <thead>
              <tr>
                <Th>Granted</Th>
                <Th>Quantity</Th>
                <Th>Duration</Th>
                <Th>By</Th>
                <Th>Reason</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.freePostingGrants.map((g) => (
                <tr key={g.id}>
                  <Td>{formatDate(g.createdAt)}</Td>
                  <Td>{g.quantity}</Td>
                  <Td>{g.durationWeeks === 2 ? "2 weeks" : "1 month"}</Td>
                  <Td>{g.createdByName}</Td>
                  <Td className="max-w-xs whitespace-normal text-slate-600">{g.reason}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </DetailCard>
      ) : null}

      <DetailCard
        title="Recent transactions"
        actions={
          <Link
            href={`/dashboard/admin/billing?employerUserId=${employerUserId}`}
            className="text-xs font-semibold text-slate-600 hover:underline"
          >
            View all
          </Link>
        }
      >
        {data.orders.length === 0 ? (
          <EmptyState message="No payments recorded." />
        ) : (
          <table className="min-w-full divide-y divide-slate-100">
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Product</Th>
                <Th>Status</Th>
                <Th>Discount</Th>
                <Th>Paid</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.orders.map((o) => (
                <tr key={o.id}>
                  <Td>{formatDate(o.completedAt ?? o.createdAt)}</Td>
                  <Td>{o.packageCode}</Td>
                  <Td>
                    <StatusBadge value={o.status === "COMPLETED" ? "PAID" : o.status} />
                  </Td>
                  <Td>
                    {o.discountPercent
                      ? `${o.discountPercent}%${o.couponCode ? ` (${o.couponCode})` : ""}`
                      : "-"}
                  </Td>
                  <Td className="font-medium text-slate-900">{formatIls(o.amountAgorot / 100)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DetailCard>

      {/* ------------------------------ Dialogs ----------------------------- */}

      <ReasonDialog
        open={dialog === "grant"}
        title="Grant free job postings"
        description="Credits are added to this employer's balance and spend exactly like purchased ones."
        confirmLabel="Grant postings"
        onClose={() => setDialog(null)}
        onConfirm={(reason) =>
          post({
            action: "grantPostings",
            quantity: Number(quantity),
            durationWeeks: Number(grantDuration),
            reason,
          })
        }
      >
        <Field label="Number of free postings" required>
          <TextInput type="number" min={1} max={500} value={quantity} onChange={setQuantity} />
        </Field>
        <Field label="Duration per posting" required>
          <Select value={grantDuration} onChange={setGrantDuration} options={DURATION_OPTIONS} />
        </Field>
      </ReasonDialog>

      <ReasonDialog
        open={dialog === "extend"}
        title="Extend job validity"
        description="An expired job is reopened as live when it is extended."
        confirmLabel="Extend"
        onClose={() => setDialog(null)}
        onConfirm={(reason) =>
          post({
            action: "extendValidity",
            jobId,
            extendDays: Number(extendDays),
            reason,
          })
        }
      >
        <Field label="Job" required>
          <Select
            value={jobId}
            onChange={setJobId}
            options={data.extendableJobs.map((j) => ({
              value: j.id,
              label: `${j.title} - ${j.status}${
                j.expiresAt ? ` (expires ${formatDate(j.expiresAt)})` : ""
              }`,
            }))}
          />
        </Field>
        <Field
          label="Extend by (days)"
          required
          hint={
            selectedJob?.expiresAt
              ? `Counted from ${formatDate(selectedJob.expiresAt)} if still in the future, otherwise from today.`
              : "Counted from today."
          }
        >
          <TextInput type="number" min={1} max={365} value={extendDays} onChange={setExtendDays} />
        </Field>
      </ReasonDialog>

      <ReasonDialog
        open={dialog === "discount"}
        title={activeDiscount ? "Change permanent discount" : "Set permanent discount"}
        description="Applies to all future purchases by this employer - one-time, subscriptions and candidate database."
        confirmLabel="Save discount"
        onClose={() => setDialog(null)}
        onConfirm={(reason) =>
          post({
            action: "setDiscount",
            discountPercent: Number(percent),
            endsAt: discountEndsAt
              ? new Date(`${discountEndsAt}T23:59:59`).toISOString()
              : null,
            reason,
          })
        }
      >
        <Field label="Discount percentage" required>
          <TextInput type="number" min={1} max={100} value={percent} onChange={setPercent} />
        </Field>
        <Field label="End date" hint="Optional. Leave blank for an open-ended discount.">
          <TextInput type="date" value={discountEndsAt} onChange={setDiscountEndsAt} />
        </Field>
      </ReasonDialog>

      <ReasonDialog
        open={dialog === "removeDiscount"}
        title="Remove permanent discount"
        description="Future purchases return to list price. The record is kept in the discounts registry."
        confirmLabel="Remove discount"
        danger
        onClose={() => setDialog(null)}
        onConfirm={(reason) => post({ action: "removeDiscount", reason })}
      />
    </>
  );
}
