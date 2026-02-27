import { Car, Circle, PencilLine, RefreshCcw, Rocket, Trash2 } from "lucide-react";

import {
  type EmployerPosting,
  type EmployerPostingStatus,
  AGENT_LABELS,
} from "./ads-types";

type EmployerAdsTableProps = {
  postings: EmployerPosting[];
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onPublish: (id: string) => void;
  onRenew: (id: string) => void;
  onClose: (id: string) => void;
  onOpenPurchase: () => void;
};

const statusUi: Record<
  EmployerPostingStatus,
  { label: string; className: string; hint: string }
> = {
  draft: {
    label: "Draft",
    className: "bg-[#EEF1FF] text-[#4B62D6]",
    hint: "Drafts are editable and do not consume quota.",
  },
  pending_payment: {
    label: "Pending payment",
    className: "bg-[#FFF4DE] text-[#A26A0A]",
    hint: "Publishing is blocked until a package is purchased.",
  },
  live: {
    label: "Live",
    className: "bg-[#E8F7F5] text-[#12B29C]",
    hint: "Live postings cannot be paused/frozen.",
  },
  closed: {
    label: "Closed",
    className: "bg-[#EEF1FF] text-[#4B62D6]",
    hint: "Closed postings are archived and hidden from matches.",
  },
  expired: {
    label: "Expired",
    className: "bg-[#FCE9E7] text-[#F06C63]",
    hint: "Renewing requires available posting quota.",
  },
};

const dateFormatter = new Intl.DateTimeFormat("en-GB");

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return dateFormatter.format(date);
}

function renderPrimaryAction(
  posting: EmployerPosting,
  handlers: Pick<
    EmployerAdsTableProps,
    | "onPublish"
    | "onRenew"
    | "onEdit"
    | "onOpenPurchase"
    | "onClose"
  >,
) {
  if (posting.status === "draft" && posting.mandatoryCount < 10) {
    return (
      <button
        type="button"
        onClick={() => handlers.onEdit(posting.id)}
        className="inline-flex items-center justify-center rounded-lg border border-[#2146f5] px-3 py-1.5 text-xs font-semibold text-[#2146f5]"
      >
        Complete criteria
      </button>
    );
  }

  if (posting.status === "pending_payment") {
    return (
      <button
        type="button"
        onClick={handlers.onOpenPurchase}
        className="inline-flex items-center justify-center rounded-lg border border-[#2146f5] px-3 py-1.5 text-xs font-semibold text-[#2146f5]"
      >
        Purchase plan
      </button>
    );
  }

  if (posting.status === "expired") {
    return (
      <button
        type="button"
        onClick={() => handlers.onRenew(posting.id)}
        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2146f5] px-3 py-1.5 text-xs font-semibold text-white"
      >
        <RefreshCcw className="h-3.5 w-3.5" />
        Renew
      </button>
    );
  }

  if (posting.status === "live") {
    return (
      <button
        type="button"
        onClick={() => handlers.onClose(posting.id)}
        className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600"
      >
        Close ad
      </button>
    );
  }

  if (posting.status === "closed") {
    return (
      <span className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-400">
        Closed
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => handlers.onPublish(posting.id)}
      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2146f5] px-3 py-1.5 text-xs font-semibold text-white"
    >
      <Rocket className="h-3.5 w-3.5" />
      Publish
    </button>
  );
}

export default function EmployerAdsTable({
  postings,
  onDelete,
  onEdit,
  onPublish,
  onRenew,
  onClose,
  onOpenPurchase,
}: EmployerAdsTableProps) {
  return (
    <section className="px-6 py-6">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
        <table className="min-w-[1040px] w-full text-sm" dir="rtl">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3 text-right font-medium">Posting</th>
              <th className="px-4 py-3 text-right font-medium">Agent type</th>
              <th className="px-4 py-3 text-center font-medium">10 criteria</th>
              <th className="px-4 py-3 text-center font-medium">Status</th>
              <th className="px-4 py-3 text-center font-medium">Published</th>
              <th className="px-4 py-3 text-center font-medium">Expires</th>
              <th className="px-4 py-3 text-center font-medium">Applicants</th>
              <th className="px-4 py-3 text-center font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {postings.map((posting) => {
              const ui = statusUi[posting.status];
              const criteriaValid = posting.mandatoryCount >= 10;

              return (
                <tr key={posting.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-4">
                    <p className="font-semibold text-slate-900">{posting.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{posting.region}</p>
                    {posting.anonymous ? (
                      <p className="mt-1 inline-flex rounded-full bg-[#EEF1FF] px-2.5 py-1 text-[11px] font-semibold text-[#4B62D6]">
                        Anonymous posting
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-slate-400">
                      Created: {formatDate(posting.createdAt)}
                    </p>
                  </td>

                  <td className="px-4 py-4 text-xs text-slate-700">
                    <div className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1">
                      <Car className="h-3.5 w-3.5 text-slate-500" />
                      {AGENT_LABELS[posting.agentType]}
                    </div>
                  </td>

                  <td className="px-4 py-4 text-center">
                    <div className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      <Circle
                        className={`h-2.5 w-2.5 fill-current ${
                          criteriaValid ? "text-[#12B29C]" : "text-[#F06C63]"
                        }`}
                      />
                      {posting.mandatoryCount}/10
                    </div>
                  </td>

                  <td className="px-4 py-4 text-center">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${ui.className}`}
                    >
                      {ui.label}
                    </span>
                    <p className="mt-1 text-[11px] text-slate-400">{ui.hint}</p>
                  </td>

                  <td className="px-4 py-4 text-center text-slate-600">
                    {formatDate(posting.publishedAt)}
                  </td>
                  <td className="px-4 py-4 text-center text-slate-600">
                    {formatDate(posting.expiresAt)}
                  </td>

                  <td className="px-4 py-4 text-center">
                    <span className="rounded-full bg-[#EEF3FF] px-3 py-1 text-xs font-semibold text-[#4B62D6]">
                      {posting.applicants}
                    </span>
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {renderPrimaryAction(posting, {
                        onEdit,
                        onPublish,
                        onRenew,
                        onOpenPurchase,
                        onClose,
                      })}
                      <button
                        type="button"
                        onClick={() => onEdit(posting.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500"
                        aria-label="Edit posting"
                      >
                        <PencilLine className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(posting.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500"
                        aria-label="Delete posting"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
