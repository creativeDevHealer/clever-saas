import type { ReactNode } from "react";

import ProfileChecklistWidget from "../../components/ProfileChecklistWidget";
import CandidateSidebar from "./CandidateSidebar";

type CandidateDashboardShellProps = {
  toolbar?: ReactNode;
  children: ReactNode;
};

export default function CandidateDashboardShell({
  toolbar,
  children,
}: CandidateDashboardShellProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-[#020617]" dir="rtl">
      <CandidateSidebar />
      <div className="flex-1 flex flex-col p-1 md:p-3 overflow-hidden">
        <div className="flex-1 bg-white rounded-[8px] md:rounded-[20px] overflow-hidden flex flex-col relative border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
          <div className="flex flex-col h-full overflow-hidden">
            {toolbar ? (
              <div className="border-b border-slate-200 bg-white text-slate-900">
                {toolbar}
              </div>
            ) : null}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-white">{children}</div>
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
