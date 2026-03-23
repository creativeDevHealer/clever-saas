"use client";

import ProfessionalSalesAssessmentFlow from "@/app/components/ProfessionalSalesAssessmentFlow";
import CandidateDashboardShell from "../components/CandidateDashboardShell";

export default function DashboardCandidateAssessmentPage() {
  return (
    <CandidateDashboardShell>
      <ProfessionalSalesAssessmentFlow
        embedded
        backHref="/dashboard/candidate/profile"
        backLabel="Back to profile"
      />
    </CandidateDashboardShell>
  );
}
