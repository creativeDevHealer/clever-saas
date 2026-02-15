import { Suspense } from "react";

import EmployerCandidatesToolbar from "../components/EmployerCandidatesToolbar";
import EmployerCandidatesTable from "../components/EmployerCandidatesTable";
import EmployerDashboardShell from "../components/EmployerDashboardShell";

export default function EmployerCandidatesPage() {
  return (
    <EmployerDashboardShell
      toolbar={
        <Suspense fallback={<div className="h-[110px]" />}>
          <EmployerCandidatesToolbar />
        </Suspense>
      }
    >
      <EmployerCandidatesTable />
    </EmployerDashboardShell>
  );
}
