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

import { Button, ErrorBanner, Field, Modal, TextArea } from "./ui";

export type ModerationAction = "SUSPENDED" | "BANNED" | "ACTIVE";

const COPY: Record<
  ModerationAction,
  { title: string; description: string; confirm: string; danger: boolean }
> = {
  SUSPENDED: {
    title: "Suspend account",
    description:
      "The user stays signed in but is refused everywhere until an admin restores them.",
    confirm: "Suspend account",
    danger: true,
  },
  BANNED: {
    title: "Ban account",
    description:
      "Permanent block. The account can only be reopened by an admin reversing this manually.",
    confirm: "Ban permanently",
    danger: true,
  },
  ACTIVE: {
    title: "Restore account",
    description: "The user regains normal access immediately.",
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
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not complete this action.");
        return;
      }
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
      description={`${copy.description} — ${userLabel}`}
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
