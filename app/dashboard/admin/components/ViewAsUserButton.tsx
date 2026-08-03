"use client";

/**
 * Enter view-as-user mode from a detail page (PRD §12).
 *
 * A reason is mandatory before entering (§12.1), and the session is
 * read-only — the copy says so, because an admin who believes they can
 * fix something while impersonating will hit a 403 and be confused.
 */

import { Eye } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import ReasonDialog from "./ReasonDialog";
import { Button } from "./ui";

export default function ViewAsUserButton({
  userId,
  userLabel,
  destination,
}: {
  userId: string;
  userLabel: string;
  /** Where to land once the session starts. */
  destination: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Eye className="h-4 w-4" aria-hidden />
        View as user
      </Button>

      <ReasonDialog
        open={open}
        title={`View as ${userLabel}`}
        description="You'll see the platform exactly as they do. The session is read-only — nothing can be changed while it's active, and it ends automatically after an hour."
        confirmLabel="Start view-as session"
        reasonHint="Required. Recorded in the audit trail with the session's start and end."
        onClose={() => setOpen(false)}
        onConfirm={async (reason) => {
          const res = await fetch("/api/admin/impersonate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId, reason }),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            return data.error ?? "Could not start the session.";
          }
          setOpen(false);
          router.push(destination);
          router.refresh();
        }}
      />
    </>
  );
}
