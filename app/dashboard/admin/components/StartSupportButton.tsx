"use client";

/**
 * Start a support conversation from a detail page (PRD §9.5).
 *
 * Used on the employer, candidate and job detail pages. A job addresses
 * its owning employer, which is what §9.5 specifies — pass `jobId` there
 * rather than resolving the employer client-side, so the server decides
 * who the message goes to.
 */

import { MessageSquarePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button, ErrorBanner, Field, Modal, TextArea } from "./ui";

export default function StartSupportButton({
  userId,
  jobId,
  recipientLabel,
  label = "Message user",
}: {
  /** Target user. Provide this or jobId, not both. */
  userId?: string;
  /** Job whose employer should receive the message. */
  jobId?: string;
  recipientLabel: string;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setBody("");
    setError(null);
    setOpen(false);
  };

  const send = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/support/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(userId ? { userId } : {}),
          ...(jobId ? { jobId } : {}),
          body: body.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not send this message.");
        return;
      }
      close();
      // Land the admin in the conversation they just started, so a reply
      // doesn't get lost in the inbox.
      router.push("/dashboard/admin/support");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <MessageSquarePlus className="h-4 w-4" aria-hidden />
        {label}
      </Button>

      <Modal
        open={open}
        title="Send a support message"
        description={`Goes to ${recipientLabel} as a message from Clever Support.`}
        onClose={close}
        footer={
          <>
            <Button onClick={close} disabled={submitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={send}
              loading={submitting}
              disabled={body.trim().length === 0}
            >
              Send message
            </Button>
          </>
        }
      >
        <ErrorBanner message={error} />
        <Field label="Message" required>
          <TextArea value={body} onChange={setBody} rows={5} />
        </Field>
      </Modal>
    </>
  );
}
