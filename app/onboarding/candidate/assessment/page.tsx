"use client";

import { useTranslations } from "next-intl";

import ProfessionalSalesAssessmentFlow from "@/app/components/ProfessionalSalesAssessmentFlow";

export default function CandidateAssessmentPage() {
  const t = useTranslations("onboarding");

  return (
    <ProfessionalSalesAssessmentFlow
      backHref="/onboarding/candidate/step-4"
      backLabel={t("assessmentPage.backStep4")}
      secondaryAction={{ href: "/onboarding/candidate/step-4", label: t("assessmentPage.continueOnboarding") }}
    />
  );
}
