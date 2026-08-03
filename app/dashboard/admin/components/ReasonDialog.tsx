"use client";

/**
 * Generic "confirm this sensitive action, and say why" dialog.
 *
 * PRD §14 requires internal reason / notes on every financial and
 * sensitive admin action, so anything that needs one uses this rather
 * than a bare window.confirm. The caller supplies the submit handler; this
 * only guarantees a non-empty reason reaches it.
 */

import { useState } from "react";

import { Button, ErrorBanner, Field, Modal, TextArea } from "./ui";

export default function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  danger,
  reasonLabel = "Internal reason / notes",
  reasonHint = "Written to the audit trail.",
  onClose,
  onConfirm,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  danger?: boolean;
  reasonLabel?: string;
  reasonHint?: string;
  onClose: () => void;
  /** Throw or return a string to surface an error and keep the dialog open. */
  onConfirm: (reason: string) => Promise<string | void>;
  /** Extra fields rendered above the reason box. */
  children?: React.ReactNode;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setReason("");
    setError(null);
    onClose();
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const message = await onConfirm(reason.trim());
      if (typeof message === "string") {
        setError(message);
        return;
      }
      setReason("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete this action.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={close}
      footer={
        <>
          <Button onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={submit}
            loading={submitting}
            disabled={reason.trim().length === 0}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <ErrorBanner message={error} />
      {children}
      <Field label={reasonLabel} required hint={reasonHint}>
        <TextArea value={reason} onChange={setReason} rows={3} />
      </Field>
    </Modal>
  );
}
