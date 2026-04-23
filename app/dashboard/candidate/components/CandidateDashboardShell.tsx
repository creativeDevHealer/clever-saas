import type { ReactNode } from "react";

import ProfileChecklistWidget from "../../components/ProfileChecklistWidget";
import CandidateSidebar from "./CandidateSidebar";

/**
 * Rendered from the candidate dashboard layout — persists across navigations
 * so the sidebar and widget don't remount on every page change. Pages that
 * need a toolbar render into `#dashboard-toolbar-slot` via
 * `DashboardToolbarSlot` (see lib/../components/DashboardToolbarSlot.tsx).
 */
export default function CandidateDashboardShell({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden bg-[#020617]" dir="rtl">
      <CandidateSidebar />
      <div className="flex-1 flex flex-col p-1 md:p-3 overflow-hidden">
        <div className="flex-1 bg-white rounded-[8px] md:rounded-[20px] overflow-hidden flex flex-col relative border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
          <div className="flex flex-col h-full overflow-hidden">
            <div id="dashboard-toolbar-slot" className="empty:hidden" />
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-white">
              {children}
            </div>
          </div>
        </div>
      </div>
      <ProfileChecklistWidget
        role="CANDIDATE"
        hideOnPaths={["/dashboard/candidate/profile"]}
      />
    </div>
  );
}
