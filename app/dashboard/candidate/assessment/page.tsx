"use client";

import { useTranslations } from "next-intl";
import ProfessionalSalesAssessmentFlow from "@/app/components/ProfessionalSalesAssessmentFlow";

export default function DashboardCandidateAssessmentPage() {
  const t = useTranslations("onboarding.assessmentPage");

  return (
    <ProfessionalSalesAssessmentFlow
      embedded
      backHref="/dashboard/candidate/profile"
      backLabel={t("backToProfile")}
    />
  );
}
