"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";

export type EmployerJobOption = { id: string; title: string };

type EmployerRejectCandidateModalProps = {
  open: boolean;
  onClose: () => void;
  candidateName: string;
  jobIdProp: string | null;
  jobTitleHint?: string | null;
  onSubmit: (payload: { jobId: string; reason: string }) => Promise<void>;
  submitting: boolean;
};

export default function EmployerRejectCandidateModal({
  open,
  onClose,
  candidateName,
  jobIdProp,
  jobTitleHint,
  onSubmit,
  submitting,
}: EmployerRejectCandidateModalProps) {
  const [reason, setReason] = useState("");
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [jobs, setJobs] = useState<EmployerJobOption[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setReason("");
      setSelectedJobId("");
      return;
    }
    if (jobIdProp) {
      setSelectedJobId(jobIdProp);
      return;
    }
    let active = true;
    setJobsLoading(true);
    fetch("/api/jobs?status=LIVE", { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: { jobs?: Array<{ id: string; title: string }> }) => {
        if (!active) return;
        setJobsLoading(false);
        const list = (payload.jobs ?? []).map((j) => ({ id: j.id, title: j.title }));
        setJobs(list);
        if (list.length === 1) setSelectedJobId(list[0].id);
      })
      .catch(() => {
        if (active) setJobsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, jobIdProp]);

  if (!open) return null;

  const effectiveJobId = jobIdProp ?? selectedJobId;
  const canSubmit = Boolean(effectiveJobId && reason.trim().length > 0 && !submitting);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="employer-reject-candidate-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 id="employer-reject-candidate-title" className="text-lg font-semibold text-slate-900">
            Reject candidate
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-slate-600">
            You are rejecting <span className="font-semibold text-slate-800">{candidateName}</span>
            {jobTitleHint ? (
              <>
                {" "}
                for <span className="font-semibold text-slate-800">{jobTitleHint}</span>
              </>
            ) : null}
            . The candidate will be notified about this. They will no longer be able to
            view this job ad.
          </p>
          {!jobIdProp ? (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Job</label>
              {jobsLoading ? (
                <p className="text-sm text-slate-500">Loading jobs…</p>
              ) : (
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">Select a job</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : null}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Rejection reason</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              className="w-full min-h-[5.5rem] resize-y rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 focus:ring-offset-0"
              placeholder="Explain why you are not moving forward…"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => {
                if (!effectiveJobId || !reason.trim()) return;
                void onSubmit({ jobId: effectiveJobId, reason: reason.trim() });
              }}
              className="w-36 rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer flex justify-center items-center"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm rejection"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
