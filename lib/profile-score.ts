/**
 * Computes a 0-100 "profile strength" score for a candidate. The score is
 * shown in the profile-completion widget to motivate candidates to flesh out
 * their profile — stronger profiles surface more matches and opportunities.
 *
 * Weights (sum = 100):
 *   Identity (15):    photo 4, name 4, phone 3, city 2, availability 2
 *   Mandatory 8 (20): 2.5 per filled field
 *   Experience (15):  1st entry 5, 2nd +5, 3rd +5
 *   Content (10):     about ≥30 chars 5, achievements ≥20 chars 5
 *   Documents (10):   resume 5, cover 3, other 2
 *   Intro video (10): uploaded 10
 *   Assessment (20):  passed 20
 *
 * The weights prioritize the fields that most improve match quality. Keep
 * this in sync with the checklist items surfaced to the user so the score
 * moves visibly when they tick an item.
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

  // Identity (15)
  if (isNonEmpty(input.profilePictureUrl)) score += 4;
  if (isNonEmpty(input.firstName) && isNonEmpty(input.lastName)) score += 4;
  if (isNonEmpty(input.phone)) score += 3;
  if (isNonEmpty(input.residenceCity)) score += 2;
  if (isNonEmpty(input.availability)) score += 2;

  // Mandatory 8 criteria (20) — 2.5 per filled field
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

  // Experience (15)
  if (input.historyCount >= 1) score += 5;
  if (input.historyCount >= 2) score += 5;
  if (input.historyCount >= 3) score += 5;

  // Content (10)
  const aboutTrim = (input.about ?? "").trim();
  const achievementsTrim = (input.achievements ?? "").trim();
  if (aboutTrim.length >= 30) score += 5;
  else if (aboutTrim.length >= 10) score += 2;
  if (achievementsTrim.length >= 20) score += 5;
  else if (achievementsTrim.length >= 5) score += 2;

  // Documents (10)
  if (isNonEmpty(input.resumeUrl)) score += 5;
  if (isNonEmpty(input.coverLetterUrl)) score += 3;
  if (isNonEmpty(input.otherFileUrl)) score += 2;

  // Intro video (10)
  if (isNonEmpty(input.introVideoUrl)) score += 10;

  // Assessment (20)
  if (input.assessmentStatus === "PASSED") score += 20;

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
