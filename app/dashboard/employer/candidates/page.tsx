import { Suspense } from "react";

import EmployerCandidatesToolbar from "../components/EmployerCandidatesToolbar";
import EmployerCandidatesTable from "../components/EmployerCandidatesTable";
import EmployerTopNav from "../components/EmployerTopNav";

export default function EmployerCandidatesPage() {
  return (
    <div className="flex h-screen flex-col bg-[#f7f8fb] text-slate-900">
      <div className="shrink-0 rounded-b-[36px] bg-gradient-to-b from-[#151739] via-[#1a1d3f] to-[#202346] text-white shadow-[0_30px_70px_rgba(12,14,40,0.45)]">
        <EmployerTopNav />
        <Suspense fallback={<div className="h-[110px]" />}>
          <EmployerCandidatesToolbar />
        </Suspense>
      </div>
      <main className="flex-1 overflow-y-auto">
        <EmployerCandidatesTable />
      </main>
    </div>
  );
}
