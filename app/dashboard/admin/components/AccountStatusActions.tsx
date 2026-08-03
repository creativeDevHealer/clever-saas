"use client";

/**
 * Account status badge + moderation buttons for the employer and candidate
 * detail pages (PRD §8.1/§8.2).
 *
 * Every action here opens the shared ModerationDialog rather than firing a
 * PATCH directly, because suspend and ban both require an internal reason.
 */

import { useState } from "react";

import ModerationDialog, { type ModerationAction } from "./ModerationDialog";
import { StatusBadge } from "./ui";

const BUTTON_BASE =
  "rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60";

export default function AccountStatusActions({
  userId,
  userLabel,
  status,
  accountStatus,
  statusReason,
  onChanged,
}: {
  userId: string;
  userLabel: string;
  /** Raw User.status — drives which buttons make sense. */
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "BANNED";
  /** Display status, which folds in the synthetic ONBOARDING state. */
  accountStatus: string;
  statusReason?: string | null;
  onChanged: () => void;
}) {
  const [action, setAction] = useState<ModerationAction | null>(null);

  const blocked = status === "SUSPENDED" || status === "BANNED";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge value={accountStatus} />
      {blocked && statusReason ? (
        <span
          className="max-w-[16rem] truncate text-xs text-slate-500"
          title={statusReason}
        >
          {statusReason}
        </span>
      ) : null}

      {blocked ? (
        <>
          <button
            type="button"
            onClick={() => setAction("ACTIVE")}
            className={`${BUTTON_BASE} bg-emerald-600 text-white hover:bg-emerald-700`}
          >
            Restore access
          </button>
          {status === "SUSPENDED" ? (
            <button
              type="button"
              onClick={() => setAction("BANNED")}
              className={`${BUTTON_BASE} bg-rose-700 text-white hover:bg-rose-800`}
            >
              Ban permanently
            </button>
          ) : null}
        </>
      ) : (
        <>
          {status === "INACTIVE" ? (
            <button
              type="button"
              onClick={() => setAction("ACTIVE")}
              className={`${BUTTON_BASE} bg-emerald-600 text-white hover:bg-emerald-700`}
            >
              Activate
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setAction("SUSPENDED")}
            className={`${BUTTON_BASE} bg-rose-600 text-white hover:bg-rose-700`}
          >
            Suspend
          </button>
          <button
            type="button"
            onClick={() => setAction("BANNED")}
            className={`${BUTTON_BASE} bg-rose-700 text-white hover:bg-rose-800`}
          >
            Ban
          </button>
        </>
      )}

      {action ? (
        <ModerationDialog
          open
          action={action}
          userId={userId}
          userLabel={userLabel}
          onClose={() => setAction(null)}
          onDone={onChanged}
        />
      ) : null}
    </div>
  );
}
