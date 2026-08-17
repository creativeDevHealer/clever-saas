/**
 * Step definitions for the in-app guided product tour ("היכרות קצרה עם Clever").
 *
 * Each step spotlights the DOM node carrying `data-tour="<target>"` and reads
 * its copy from the `productTour` i18n namespace, so re-wording the tour later
 * is a `messages/*.json` change only — no component edits.
 *
 * Order matters: per the PRD the support-chat step is always last for both
 * roles (candidate = 4 steps, employer = 5 steps).
 */

export type TourRole = "CANDIDATE" | "EMPLOYER";

export type TourStep = {
  /** Value of the `data-tour` attribute on the element to spotlight. */
  target: string;
  /** Key under the `productTour` namespace holding the tooltip heading. */
  titleKey: string;
  /** Key under the `productTour` namespace holding the tooltip body. */
  bodyKey: string;
};

const CANDIDATE_TOUR_STEPS: readonly TourStep[] = [
  {
    target: "candidate-jobs",
    titleKey: "candidate.jobsTitle",
    bodyKey: "candidate.jobsBody",
  },
  {
    target: "candidate-applications",
    titleKey: "candidate.applicationsTitle",
    bodyKey: "candidate.applicationsBody",
  },
  {
    target: "candidate-profile",
    titleKey: "candidate.profileTitle",
    bodyKey: "candidate.profileBody",
  },
  {
    target: "support-chat",
    titleKey: "candidate.supportTitle",
    bodyKey: "candidate.supportBody",
  },
];

const EMPLOYER_TOUR_STEPS: readonly TourStep[] = [
  {
    target: "employer-jobs",
    titleKey: "employer.jobsTitle",
    bodyKey: "employer.jobsBody",
  },
  {
    target: "employer-candidates",
    titleKey: "employer.candidatesTitle",
    bodyKey: "employer.candidatesBody",
  },
  {
    target: "employer-search",
    titleKey: "employer.searchTitle",
    bodyKey: "employer.searchBody",
  },
  {
    target: "employer-billing",
    titleKey: "employer.billingTitle",
    bodyKey: "employer.billingBody",
  },
  {
    target: "support-chat",
    titleKey: "employer.supportTitle",
    bodyKey: "employer.supportBody",
  },
];

export function stepsForRole(role: TourRole): readonly TourStep[] {
  return role === "EMPLOYER" ? EMPLOYER_TOUR_STEPS : CANDIDATE_TOUR_STEPS;
}
