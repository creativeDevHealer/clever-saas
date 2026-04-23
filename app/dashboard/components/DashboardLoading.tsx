import { Loader2 } from "lucide-react";

/**
 * Loading state for dashboard routes. Shell (sidebar + widget) lives in the
 * layout and persists across navigations, so this only fills the main
 * content area.
 */
export default function DashboardLoading() {
  return (
    <div className="flex h-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
    </div>
  );
}
