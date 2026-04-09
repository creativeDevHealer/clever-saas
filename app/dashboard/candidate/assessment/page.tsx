"use client";

import { useTranslations } from "next-intl";
import ProfessionalSalesAssessmentFlow from "@/app/components/ProfessionalSalesAssessmentFlow";
import CandidateDashboardShell from "../components/CandidateDashboardShell";

export default function DashboardCandidateAssessmentPage() {
  const t = useTranslations("onboarding.assessmentPage");

  return (
    <CandidateDashboardShell>
      <ProfessionalSalesAssessmentFlow
        embedded
        backHref="/dashboard/candidate/profile"
        backLabel={t("backToProfile")}
      />
    </CandidateDashboardShell>
  );
}
