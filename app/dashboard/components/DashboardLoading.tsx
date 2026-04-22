import { Loader2 } from "lucide-react";

/**
 * Shared loading skeleton for dashboard route transitions. Matches the
 * `CandidateDashboardShell` / `EmployerDashboardShell` outer chrome (dark
 * viewport + rounded white card) so the transition from the current page
 * to this placeholder doesn't jolt the layout.
 *
 * The sidebar is intentionally rendered as a grey column rather than the
 * real sidebar component — that keeps navigations cheap (no refetching of
 * notifications / unread counts during the transition).
 */
export default function DashboardLoading() {
  return (
    <div className="flex h-screen overflow-hidden bg-[#020617]" dir="rtl">
      <aside className="h-full w-[280px] shrink-0 border-r border-white/5 bg-[#0b0f2a]" />
      <div className="flex-1 flex flex-col p-1 md:p-3 overflow-hidden">
        <div className="flex-1 bg-white rounded-[8px] md:rounded-[20px] overflow-hidden flex items-center justify-center border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
        </div>
      </div>
    </div>
  );
}
