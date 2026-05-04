/**
 * Computes a 0-100 "profile strength" score for a candidate. The score
 * mirrors the five checklist items surfaced in the profile-completion
 * widget — each completed item contributes 20 points so that ticking the
 * full checklist always lands on 100 (a "ready" profile). Anything not in
 * the checklist must not move the score, otherwise users see a discrepancy
 * between the checked items and the ring.
 *
 * Weights (sum = 100, 20 per checklist item):
 *   Profile photo:        20
 *   Mandatory 8 criteria: 20 (2.5 per filled field, partial credit)
 *   Experience:           20 (≥1 employment history entry)
 *   Assessment passed:    20
 *   Intro video uploaded: 20
 */

function isNonEmpty(value: string | null | undefined) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasNumber(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value);
}

export type CandidateScoreInput = {
  profilePictureUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  residenceCity?: string | null;
  availability?: string | null;
  jobRegion?: string | null;
  agentType?: string | null;
  employmentScope?: string | null;
  employmentType?: string | null;
  leadTypes?: string | null;
  languages?: string | null;
  baseSalaryExpectation?: number | null;
  totalSalaryExpectation?: number | null;
  about?: string | null;
  achievements?: string | null;
  resumeUrl?: string | null;
  coverLetterUrl?: string | null;
  otherFileUrl?: string | null;
  introVideoUrl?: string | null;
  assessmentStatus?: string | null;
  historyCount: number;
};

export function computeCandidateProfileScore(input: CandidateScoreInput): number {
  let score = 0;

  // Profile photo (20)
  if (isNonEmpty(input.profilePictureUrl)) score += 20;

  // Mandatory 8 criteria (20) — 2.5 per filled field for partial credit
  const mandatoryFlags = [
    isNonEmpty(input.jobRegion),
    isNonEmpty(input.agentType),
    isNonEmpty(input.employmentScope),
    isNonEmpty(input.employmentType),
    isNonEmpty(input.leadTypes),
    isNonEmpty(input.languages),
    hasNumber(input.baseSalaryExpectation),
    hasNumber(input.totalSalaryExpectation),
  ];
  score += mandatoryFlags.filter(Boolean).length * 2.5;

  // Experience (20) — one entry is enough; the checklist only checks ≥1
  if (input.historyCount >= 1) score += 20;

  // Assessment (20)
  if (input.assessmentStatus === "PASSED") score += 20;

  // Intro video (20)
  if (isNonEmpty(input.introVideoUrl)) score += 20;

  return Math.max(0, Math.min(100, Math.round(score)));
}

export type EmployerScoreInput = {
  completedItems: number;
  totalItems: number;
};

/**
 * Employer checklist is binary compliance (verified registration, active
 * subscription, etc.), so the score is just the proportion of completed
 * items expressed on the same 0-100 scale. Keeps the widget UI uniform
 * across roles.
 */
export function computeEmployerProfileScore(input: EmployerScoreInput): number {
  if (input.totalItems <= 0) return 0;
  return Math.round((input.completedItems / input.totalItems) * 100);
}
