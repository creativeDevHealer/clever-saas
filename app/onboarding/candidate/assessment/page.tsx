"use client";

import ProfessionalSalesAssessmentFlow from "@/app/components/ProfessionalSalesAssessmentFlow";

export default function CandidateAssessmentPage() {
  return (
    <ProfessionalSalesAssessmentFlow
      backHref="/onboarding/candidate/step-5"
      backLabel="Back to step 5"
      secondaryAction={{ href: "/onboarding/candidate/step-5", label: "Continue onboarding" }}
    />
  );
}
