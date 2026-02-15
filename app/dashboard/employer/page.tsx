import { Suspense } from "react";

import EmployerAdsTable from "./components/EmployerAdsTable";
import EmployerAdsToolbar from "./components/EmployerAdsToolbar";
import EmployerDashboardShell from "./components/EmployerDashboardShell";

export default function EmployerDashboard() {
  return (
    <EmployerDashboardShell
      toolbar={
        <Suspense fallback={<div className="h-[110px]" />}>
          <EmployerAdsToolbar />
        </Suspense>
      }
    >
      <EmployerAdsTable />
    </EmployerDashboardShell>
  );
}
