"use client";

/**
 * Persistent banner shown while an admin is viewing as another user
 * (PRD §12).
 *
 * It is deliberately loud and fixed to the top of the viewport: the whole
 * risk of view-as mode is an admin forgetting which account they're
 * looking at. It also carries the only exit, so leaving is always one
 * click away from wherever they've navigated to.
 */

import { Eye, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ImpersonationBanner({
  targetName,
  adminName,
}: {
  targetName: string;
  adminName: string;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const exit = async () => {
    setLeaving(true);
    try {
      await fetch("/api/admin/impersonate", { method: "DELETE" });
      router.push("/dashboard/admin");
      router.refresh();
    } catch {
      setLeaving(false);
    }
  };

  return (
    <div
      dir="ltr"
      className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950"
    >
      <Eye className="h-4 w-4 shrink-0" aria-hidden />
      <span>
        Viewing as <strong>{targetName}</strong> - read-only. Signed in as {adminName}.
      </span>
      <button
        type="button"
        onClick={exit}
        disabled={leaving}
        className="inline-flex items-center gap-1.5 rounded-md bg-amber-950/90 px-3 py-1 text-xs font-semibold text-amber-50 transition hover:bg-amber-950 disabled:opacity-70"
      >
        {leaving ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
        Exit view-as mode
      </button>
    </div>
  );
}
