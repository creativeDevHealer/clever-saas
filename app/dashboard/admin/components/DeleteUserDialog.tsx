"use client";

/**
 * Irreversible account deletion (lib/account-deletion.ts). Asks for an
 * internal reason and for the admin to type DELETE, so it can't happen
 * through a stray click next to Suspend / Ban.
 */

import { useState } from "react";
import { toast } from "sonner";

import { Button, ErrorBanner, Field, Modal, TextArea, TextInput } from "./ui";

const CONFIRM_WORD = "DELETE";

export default function DeleteUserDialog({
  open,
  userId,
  userLabel,
  banned,
  onClose,
  onDeleted,
}: {
  open: boolean;
  userId: string;
  userLabel: string;
  /** Deleting a banned account frees its email/phone — worth a warning. */
  banned: boolean;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [reason, setReason] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    reason.trim().length > 0 && confirmText.trim().toUpperCase() === CONFIRM_WORD;

  const close = () => {
    setReason("");
    setConfirmText("");
    setError(null);
    onClose();
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not delete this account.");
        return;
      }
      toast.success(`${userLabel} was deleted.`);
      for (const warning of (data.warnings ?? []) as string[]) toast.warning(warning);
      onClose();
      onDeleted();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Delete account"
      description={`Permanently delete ${userLabel}`}
      onClose={close}
      footer={
        <>
          <Button onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={submit} loading={submitting} disabled={!canSubmit}>
            Delete permanently
          </Button>
        </>
      }
    >
      <ErrorBanner message={error} />
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
        <p className="font-semibold">This cannot be undone.</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          <li>Name, email, phone, profile details and uploaded files are erased.</li>
          <li>The login is removed, so the email can be used for a new signup.</li>
          <li>Any jobs are closed and paid subscriptions cancelled.</li>
          <li>Payments, invoices, messages and the audit trail are kept under &quot;Deleted user&quot;.</li>
        </ul>
      </div>
      {banned ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          This account is banned. Deleting it frees its email and phone for new signups — keep the
          ban instead if this person should stay blocked.
        </p>
      ) : null}
      <Field label="Internal reason / notes" required hint="Written to the audit trail.">
        <TextArea
          value={reason}
          onChange={setReason}
          rows={3}
          placeholder="Why is this account being deleted?"
        />
      </Field>
      <Field label={`Type ${CONFIRM_WORD} to confirm`} required>
        <TextInput value={confirmText} onChange={setConfirmText} placeholder={CONFIRM_WORD} />
      </Field>
    </Modal>
  );
}
