"use client";

import ProfessionalSalesAssessmentFlow from "@/app/components/ProfessionalSalesAssessmentFlow";

export default function CandidateAssessmentPage() {
  return (
    <ProfessionalSalesAssessmentFlow
      backHref="/onboarding/candidate/step-4"
      backLabel="Back to step 4"
      secondaryAction={{ href: "/onboarding/candidate/step-4", label: "Continue onboarding" }}
    />
  );
}
