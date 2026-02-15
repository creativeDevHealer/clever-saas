import { Suspense } from "react";

import EmployerSearchToolbar from "../components/EmployerSearchToolbar";
import EmployerSearchResults from "../components/EmployerSearchResults";
import EmployerDashboardShell from "../components/EmployerDashboardShell";

export default function EmployerSearchPage() {
  return (
    <EmployerDashboardShell
      toolbar={
        <Suspense fallback={<div className="h-[110px]" />}>
          <EmployerSearchToolbar />
        </Suspense>
      }
    >
      <EmployerSearchResults />
    </EmployerDashboardShell>
  );
}
