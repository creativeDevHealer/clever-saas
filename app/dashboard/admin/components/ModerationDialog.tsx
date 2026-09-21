"use client";

/**
 * Suspend / ban / restore dialog (PRD §8.2).
 *
 * Shared by the Reports inbox and the employer & candidate detail pages so
 * the mandatory-reason rule looks and behaves identically wherever an
 * admin blocks an account. The server enforces the same rule in
 * `applyModeration` — this is the affordance, not the guard.
 */

import { useState } from "react";
import { toast } from "sonner";

import { Button, ErrorBanner, Field, Modal, TextArea } from "./ui";

export type ModerationAction = "SUSPENDED" | "BANNED" | "ACTIVE";

const COPY: Record<
  ModerationAction,
  { title: string; description: string; confirm: string; danger: boolean }
> = {
  SUSPENDED: {
    title: "Suspend account",
    description:
      "Temporary. Locks the user out, hides their jobs and profile from other users, and pauses subscription billing. Restoring brings everything back.",
    confirm: "Suspend account",
    danger: true,
  },
  BANNED: {
    title: "Ban account",
    description:
      "Permanent. Locks the user out and hides their profile, closes their live jobs, cancels paid subscriptions and blocks signup with the same phone. A later restore reopens access only - closed jobs and cancelled subscriptions stay that way.",
    confirm: "Ban permanently",
    danger: true,
  },
  ACTIVE: {
    title: "Restore account",
    description:
      "The user regains normal access immediately. After a suspension their jobs, profile and billing resume; after a ban, closed jobs and cancelled subscriptions stay closed.",
    confirm: "Restore access",
    danger: false,
  },
};

export default function ModerationDialog({
  open,
  action,
  userId,
  userLabel,
  onClose,
  onDone,
}: {
  open: boolean;
  action: ModerationAction;
  userId: string;
  userLabel: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const copy = COPY[action];
  // A reason is mandatory for blocking actions and optional for a restore,
  // matching the server-side rule in lib/moderation.ts.
  const reasonRequired = action !== "ACTIVE";
  const canSubmit = !reasonRequired || reason.trim().length > 0;

  const close = () => {
    setReason("");
    setError(null);
    onClose();
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/moderation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: action, reason: reason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not complete this action.");
        return;
      }
      // Billing steps that didn't go through (e.g. a Stripe error). The
      // status change itself succeeded, so these are follow-ups, not errors.
      for (const warning of (data.warnings ?? []) as string[]) toast.warning(warning);
      setReason("");
      onDone();
      onClose();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={copy.title}
      description={`${copy.description} - ${userLabel}`}
      onClose={close}
      footer={
        <>
          <Button onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant={copy.danger ? "danger" : "primary"}
            onClick={submit}
            loading={submitting}
            disabled={!canSubmit}
          >
            {copy.confirm}
          </Button>
        </>
      }
    >
      <ErrorBanner message={error} />
      <Field
        label="Internal reason / notes"
        required={reasonRequired}
        hint="Stored on the account and written to the audit trail."
      >
        <TextArea
          value={reason}
          onChange={setReason}
          rows={4}
          placeholder="Why is this account being actioned?"
        />
      </Field>
    </Modal>
  );
}
