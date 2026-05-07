import { serializeMultiSelect } from "@/lib/matching-criteria";

export const CANDIDATE_ONBOARDING_DRAFT_KEY = "clever:candidateOnboarding:v1";
export const EMPLOYER_ONBOARDING_DRAFT_KEY = "clever:employerOnboarding:v1";
export const PENDING_ONBOARDING_ROLE_KEY = "clever:pendingOnboardingRole";
export const SIGNUP_DRAFT_KEY = "clever:signupDraft:v1";

export type SignupDraftV1 = {
  v: 1;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

export function splitFullNameForSignup(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function readSignupDraft(): SignupDraftV1 | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SIGNUP_DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SignupDraftV1;
    if (data?.v !== 1) return null;
    return {
      v: 1,
      firstName: data.firstName ?? "",
      lastName: data.lastName ?? "",
      email: data.email ?? "",
      phone: data.phone ?? "",
    };
  } catch {
    return null;
  }
}

export function writeSignupDraft(fields: { firstName: string; lastName: string; email: string; phone: string }): void {
  const payload: SignupDraftV1 = { v: 1, ...fields };
  localStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify(payload));
}

export function clearSignupDraft(): void {
  localStorage.removeItem(SIGNUP_DRAFT_KEY);
}

export type PendingOnboardingRole = "CANDIDATE" | "EMPLOYER";

export function readPendingOnboardingRole(): PendingOnboardingRole | null {
  if (typeof window === "undefined") return null;
  const v = sessionStorage.getItem(PENDING_ONBOARDING_ROLE_KEY);
  if (v === "CANDIDATE" || v === "EMPLOYER") return v;
  return null;
}

export function setPendingOnboardingRole(role: PendingOnboardingRole): void {
  sessionStorage.setItem(PENDING_ONBOARDING_ROLE_KEY, role);
}

export function clearPendingOnboardingRole(): void {
  sessionStorage.removeItem(PENDING_ONBOARDING_ROLE_KEY);
}

export async function postPendingOnboardingRoleForRoute(
  route: "candidate" | "employer",
): Promise<{ ok: boolean; error?: "unauthorized" | "save" | "mismatch" }> {
  if (typeof window === "undefined") return { ok: true };
  const pending = readPendingOnboardingRole();
  if (!pending) return { ok: true };
  const expected: PendingOnboardingRole = route === "candidate" ? "CANDIDATE" : "EMPLOYER";
  if (pending !== expected) {
    return { ok: false, error: "mismatch" };
  }
  const res = await fetch("/api/onboarding/role", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: pending }),
  });
  if (res.status === 401) return { ok: false, error: "unauthorized" };
  if (!res.ok) {
    return { ok: false, error: "save" };
  }
  clearPendingOnboardingRole();
  return { ok: true };
}

export type CandidateOnboardingDraftV1 = {
  v: 1;
  profilePictureUrl: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  jobRegion: string[];
  agentTypes: string[];
  employmentScope: string[];
  baseSalary: string;
  totalSalary: string;
  about?: string;
  achievements?: string;
  currentEmployerAnonymous?: boolean;
  introVideoUrl?: string;
  salesCallRecordingUrl?: string;
  existingResumeUrl?: string;
  existingCoverUrl?: string;
  existingOtherUrl?: string;
};

export type EmployerOnboardingDraftV1 = {
  v: 1;
  companyName: string;
  website: string;
  industry: string;
  companySize: string;
  companyDescription: string;
  logoUrl: string;
  businessIdType: string;
  businessIdValue: string;
  billingEmail: string;
  billingAddress: string;
  contactName: string;
};

export function defaultCandidateDraft(): CandidateOnboardingDraftV1 {
  return {
    v: 1,
    profilePictureUrl: "",
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    jobRegion: [],
    agentTypes: [],
    employmentScope: [],
    baseSalary: "",
    totalSalary: "",
  };
}

export function defaultEmployerDraft(): EmployerOnboardingDraftV1 {
  return {
    v: 1,
    companyName: "",
    website: "",
    industry: "",
    companySize: "",
    companyDescription: "",
    logoUrl: "",
    businessIdType: "",
    businessIdValue: "",
    billingEmail: "",
    billingAddress: "",
    contactName: "",
  };
}

export function readCandidateDraft(): CandidateOnboardingDraftV1 | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CANDIDATE_ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as CandidateOnboardingDraftV1;
    if (data?.v !== 1) return null;
    return {
      ...defaultCandidateDraft(),
      ...data,
      v: 1,
      jobRegion: Array.isArray(data.jobRegion) ? data.jobRegion : [],
      agentTypes: Array.isArray(data.agentTypes) ? data.agentTypes : [],
      employmentScope: Array.isArray(data.employmentScope) ? data.employmentScope : [],
    };
  } catch {
    return null;
  }
}

export function writeCandidateDraft(data: CandidateOnboardingDraftV1): void {
  sessionStorage.setItem(CANDIDATE_ONBOARDING_DRAFT_KEY, JSON.stringify(data));
}

export function mergeCandidateDraft(patch: Partial<CandidateOnboardingDraftV1>): void {
  const cur = readCandidateDraft() ?? defaultCandidateDraft();
  writeCandidateDraft({
    ...cur,
    ...patch,
    v: 1,
    jobRegion: patch.jobRegion ?? cur.jobRegion,
    agentTypes: patch.agentTypes ?? cur.agentTypes,
    employmentScope: patch.employmentScope ?? cur.employmentScope,
  });
}

export function clearCandidateDraft(): void {
  sessionStorage.removeItem(CANDIDATE_ONBOARDING_DRAFT_KEY);
}

export function readEmployerDraft(): EmployerOnboardingDraftV1 | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(EMPLOYER_ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as EmployerOnboardingDraftV1;
    if (data?.v !== 1) return null;
    return { ...defaultEmployerDraft(), ...data, v: 1 };
  } catch {
    return null;
  }
}

export function writeEmployerDraft(data: EmployerOnboardingDraftV1): void {
  sessionStorage.setItem(EMPLOYER_ONBOARDING_DRAFT_KEY, JSON.stringify(data));
}

export function mergeEmployerDraft(patch: Partial<EmployerOnboardingDraftV1>): void {
  const cur = readEmployerDraft() ?? defaultEmployerDraft();
  writeEmployerDraft({ ...cur, ...patch, v: 1 });
}

export function clearEmployerDraft(): void {
  sessionStorage.removeItem(EMPLOYER_ONBOARDING_DRAFT_KEY);
}

/**
 * Wipe every piece of onboarding state we keep in the browser. Call at every
 * auth boundary — sign-out, sign-in, sign-up — so that the next user's session
 * never sees leftover form data from the previous one. Without this, a logout
 * + login as a different account leaves the previous user's drafts in
 * `sessionStorage`/`localStorage` and they get pre-filled into the new
 * account's onboarding forms (and would be saved to the wrong profile on
 * submit).
 */
export function clearAllOnboardingStorage(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(CANDIDATE_ONBOARDING_DRAFT_KEY);
    sessionStorage.removeItem(EMPLOYER_ONBOARDING_DRAFT_KEY);
    sessionStorage.removeItem(PENDING_ONBOARDING_ROLE_KEY);
    localStorage.removeItem(SIGNUP_DRAFT_KEY);
  } catch {
    /* storage access denied — nothing to do */
  }
}

export function parseOptionalSalary(value: string): number | null {
  const normalized = value.replace(/,/g, "").trim();
  if (!normalized) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.round(parsed));
}

export function buildCandidateOnboardingPatchBody(
  draft: CandidateOnboardingDraftV1,
  step4?: {
    currentEmployerAnonymous?: boolean;
    resumeUrl?: string | null;
    coverLetterUrl?: string | null;
    introVideoUrl?: string | null;
    salesCallRecordingUrl?: string | null;
    otherFileUrl?: string | null;
  },
) {
  const onboardingCompleted = true;
  const onboardingStep = 4;
  return {
    onboardingStep,
    onboardingCompleted,
    profilePictureUrl: draft.profilePictureUrl || null,
    firstName: draft.firstName.trim() || null,
    lastName: draft.lastName.trim() || null,
    phone: draft.phone.trim() || null,
    email: draft.email.trim() || null,
    jobRegion: serializeMultiSelect(draft.jobRegion) || null,
    agentType: serializeMultiSelect(draft.agentTypes) || null,
    employmentScope: serializeMultiSelect(draft.employmentScope) || null,
    baseSalaryExpectation: parseOptionalSalary(draft.baseSalary),
    totalSalaryExpectation: parseOptionalSalary(draft.totalSalary),
    about: draft.about?.trim() || null,
    achievements: draft.achievements?.trim() || null,
    ...(step4
      ? {
        currentEmployerAnonymous: step4.currentEmployerAnonymous,
        // Only emit upload fields that the caller explicitly provided so a
        // missing field doesn't accidentally clear an existing DB value
        // (e.g. coverLetterUrl/otherFileUrl when the new onboarding flow
        // no longer touches them).
        ...(step4.resumeUrl !== undefined ? { resumeUrl: step4.resumeUrl } : {}),
        ...(step4.coverLetterUrl !== undefined ? { coverLetterUrl: step4.coverLetterUrl } : {}),
        ...(step4.introVideoUrl !== undefined ? { introVideoUrl: step4.introVideoUrl } : {}),
        ...(step4.salesCallRecordingUrl !== undefined ? { salesCallRecordingUrl: step4.salesCallRecordingUrl } : {}),
        ...(step4.otherFileUrl !== undefined ? { otherFileUrl: step4.otherFileUrl } : {}),
      }
      : {}),
  };
}

export function buildEmployerOnboardingPatchBody(draft: EmployerOnboardingDraftV1) {
  return {
    companyName: draft.companyName || null,
    website: draft.website || null,
    industry: draft.industry || null,
    companySize: draft.companySize || null,
    companyDescription: draft.companyDescription || null,
    logoUrl: draft.logoUrl || null,
    businessIdType: draft.businessIdType || null,
    businessIdValue: draft.businessIdValue || null,
    billingEmail: draft.billingEmail || null,
    billingAddress: draft.billingAddress || null,
    contactName: draft.contactName || null,
    onboardingCompleted: true,
  };
}
