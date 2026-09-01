import { z } from "zod";

import { validateStaticProfessionalSalesAnswers } from "@/lib/static-professional-sales-assessment";

export const registerSchema = z.object({
  fullName: z.string().min(2),
  email: z.email(),
  phone: z.string().min(6).optional().nullable(),
  password: z.string().min(8),
  role: z.enum(["CANDIDATE", "EMPLOYER"]),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const candidateOnboardingSchema = z.object({
  onboardingStep: z.number().min(1).max(6).optional(),
  onboardingCompleted: z.boolean().optional(),
  profilePictureUrl: z.string().optional().nullable(),
  jobRegion: z.string().optional().nullable(),
  agentType: z.string().optional().nullable(),
  residenceCity: z.string().optional().nullable(),
  availability: z.string().optional().nullable(),
  employmentScope: z.string().optional().nullable(),
  employmentType: z.string().optional().nullable(),
  leadTypes: z.string().optional().nullable(),
  baseSalaryExpectation: z.number().int().nonnegative().optional().nullable(),
  totalSalaryExpectation: z.number().int().nonnegative().optional().nullable(),
  languages: z.string().optional().nullable(),
  candidateBenefitsPerks: z.string().optional().nullable(),
  currentEmployerAnonymous: z.boolean().optional(),
  databaseOptIn: z.boolean().optional(),
  whatsappConsent: z.boolean().optional(),
  about: z.string().optional().nullable(),
  achievements: z.string().optional().nullable(),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
  resumeUrl: z.string().optional().nullable(),
  coverLetterUrl: z.string().optional().nullable(),
  introVideoUrl: z.string().optional().nullable(),
  introVideoVisibleBeforeApply: z.boolean().optional(),
  salesCallRecordingUrl: z.string().optional().nullable(),
  otherFileUrl: z.string().optional().nullable(),
  educationInstitution: z.string().optional().nullable(),
  educationProgram: z.string().optional().nullable(),
  educationStartYear: z.number().int().optional().nullable(),
  educationEndYear: z.number().int().optional().nullable(),
  certificationIssuer: z.string().optional().nullable(),
  certificationName: z.string().optional().nullable(),
  certificationStartYear: z.number().int().optional().nullable(),
  certificationEndYear: z.number().int().optional().nullable(),
  onboardingRole: z.enum(["candidate", "employer"]).optional(),
});

export const employerOnboardingSchema = z.object({
  onboardingCompleted: z.boolean().optional(),
  companyName: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  industry: z.string().optional().nullable(),
  companySize: z.string().optional().nullable(),
  companyDescription: z.string().optional().nullable(),
  logoUrl: z.string().optional().nullable(),
  businessIdType: z.string().optional().nullable(),
  businessIdValue: z.string().optional().nullable(),
  billingEmail: z.string().optional().nullable(),
  billingAddress: z.string().optional().nullable(),
  contactName: z.string().optional().nullable(),
  companyAnonymous: z.boolean().optional(),
  hideCompanySize: z.boolean().optional(),
  postingDurationWeeks: z.number().int().refine((value) => value === 2 || value === 4).optional(),
  postingPackageSize: z.number().int().nonnegative().optional(),
  subscription: z
    .object({
      active: z.boolean().optional(),
      planType: z.enum(["BASIC", "PREMIUM"]).optional(),
      tokensRemaining: z.number().int().nonnegative().optional(),
      durationWeeks: z.number().int().refine((value) => value === 2 || value === 4).optional(),
      expiresAt: z.string().datetime().optional().nullable(),
    })
    .optional(),
});

export const createJobSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional().nullable(),
  adVisibility: z.string().optional().nullable(),
  adDuration: z.number().int().nonnegative().optional().nullable(),
  requiredExperience: z.string().optional().nullable(),
  keyResponsibilities: z.string().optional().nullable(),
  minimumRequirements: z.string().optional().nullable(),
  jobRegion: z.string().optional().nullable(),
  workLocation: z.string().optional().nullable(),
  salesInteractionFormat: z.string().optional().nullable(),
  employmentScope: z.string().optional().nullable(),
  daysWorkingHoursRange: z.string().optional().nullable(),
  languagesRequired: z.string().optional().nullable(),
  employmentType: z.string().optional().nullable(),
  productsServicesSold: z.string().optional().nullable(),
  customerTypes: z.string().optional().nullable(),
  leadOrigin: z.string().optional().nullable(),
  averageTenureSalesReps: z.string().optional().nullable(),
  averageDealSize: z.number().int().nonnegative().optional().nullable(),
  baseSalary: z.number().int().nonnegative().optional().nullable(),
  averageTotalCompensation: z.number().int().nonnegative().optional().nullable(),
  maximumTotalCompensation: z.number().int().nonnegative().optional().nullable(),
  hideBaseSalary: z.boolean().optional(),
  hideAverageTotalCompensation: z.boolean().optional(),
  trainingProgramAvailable: z.string().optional().nullable(),
  trainingProgramDuration: z.string().optional().nullable(),
  salesDepartmentTenure: z.string().optional().nullable(),
  salesDepartmentSize: z.string().optional().nullable(),
  salesManagerTenure: z.string().optional().nullable(),
  companyTenure: z.string().optional().nullable(),
  salesMethodology: z.string().optional().nullable(),
  salesRepBenefitsPerks: z.string().optional().nullable(),
  kpisMeasurements: z.string().optional().nullable(),
  coachingRoutineCoachType: z.string().optional().nullable(),
  totalSalary: z.number().int().nonnegative().optional().nullable(),
  status: z.enum(["DRAFT", "PENDING_PAYMENT", "LIVE", "CLOSED", "EXPIRED"]).optional(),
  editorMode: z.enum(["REGULAR", "ADVANCED"]).optional().nullable(),
});

export const updateJobSchema = createJobSchema.partial().extend({
  status: z.enum(["DRAFT", "PENDING_PAYMENT", "LIVE", "CLOSED", "EXPIRED"]).optional(),
});

export const fullJobPostingSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional().nullable(),
  anonymous: z.boolean().optional(),
  agentType: z.string().min(1),
  leadTypes: z.string().min(1),
  employmentExtent: z.string().min(1),
  geographicFocus: z.string().min(1),
  languages: z.string().min(1),
  experienceBracket: z.string().min(1),
  customerTypes: z.string().min(1),
  baseSalary: z.number().int().nonnegative(),
  totalSalary: z.number().int().nonnegative(),
  employmentType: z.string().min(1),
  optionalFieldsJson: z.string().optional().nullable(),
});

export const applyJobSchema = z.object({
  note: z.string().max(1000).optional().nullable(),
});

export const rejectCandidateForJobSchema = z.object({
  jobId: z.string().min(1),
  reason: z.string().min(1).max(8000),
});

export const cancelCandidateRejectionSchema = z.object({
  jobId: z.string().min(1),
});

const customerTypesInputSchema = z
  .union([z.string().min(1), z.array(z.string().min(1))])
  .optional()
  .nullable();

export const employmentHistoryCreateSchema = z.object({
  startMonth: z.number().int().min(1).max(12),
  startYear: z.number().int().min(1900),
  endMonth: z.number().int().min(1).max(12).optional().nullable(),
  endYear: z.number().int().min(1900).optional().nullable(),
  isCurrent: z.boolean().optional(),
  companyName: z.string().min(1).max(160),
  companySells: z.string().min(1).max(160),
  averageDealSize: z.string().min(1).max(160),
  leadOrigin: z.string().min(1).max(160),
  customerTypes: customerTypesInputSchema,
  salesInteractionFormat: z.string().min(1).max(160),
  roleTitle: z.string().min(1).max(160),
});

export const employmentHistoryUpdateSchema = employmentHistoryCreateSchema.partial();

export const updateApplicationSchema = z.object({
  bookmarked: z.boolean().optional(),
});

export const publishJobSchema = z.object({
  durationWeeks: z.number().int().refine((value) => value === 2 || value === 4).optional(),
});

export const checkoutSessionSchema = z.object({
  planType: z.enum(["BASIC", "PREMIUM"]),
  postingPackageSize: z.number().int().min(1).max(100),
  durationWeeks: z.number().int().refine((value) => value === 2 || value === 4),
  context: z.enum(["onboarding", "dashboard"]).optional(),
});

export const candidateSearchQuerySchema = z.object({
  q: z.string().optional(),
  agentType: z.string().optional(),
  employmentType: z.string().optional(),
  geographicFocus: z.string().optional(),
  languages: z.string().optional(),
  employmentExtent: z.string().optional(),
  leadTypes: z.string().optional(),
  experienceBracket: z.string().optional(),
  customerTypes: z.string().optional(),
  minSalary: z.coerce.number().int().nonnegative().optional(),
  maxSalary: z.coerce.number().int().nonnegative().optional(),
});

export const assessmentSubmissionSchema = z
  .object({
    answers: z
      .array(
        z.object({
          questionId: z.number().int().min(1).max(15),
          optionId: z.number().int().min(1).max(4),
        }),
      )
      .length(15),
  })
  .superRefine((data, ctx) => {
    const message = validateStaticProfessionalSalesAnswers(data.answers);
    if (message) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message, path: ["answers"] });
    }
  });

export const favoriteCandidateSchema = z.object({
  candidateId: z.string().min(1),
});

export const contactRequestSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.email(),
  phone: z.string().min(6).max(40).optional().nullable(),
  company: z.string().min(2).max(120).optional().nullable(),
  source: z.enum(["candidate", "employer"]).optional(),
  message: z.string().min(10).max(3000),
});

/**
 * Admin-panel record creation.
 *
 * `password` is set by the admin and shown to them once so they can hand it
 * over — see /api/admin/{candidates,employers} POST. `markOnboarded` skips the
 * onboarding wizard on first login, which is the whole point of creating an
 * account here rather than registering one.
 */
const adminAccountFields = {
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  email: z.email(),
  phone: z.string().trim().min(6).optional().nullable(),
  password: z.string().min(8),
  markOnboarded: z.boolean().optional(),
};

export const adminCreateCandidateSchema = z.object({ ...adminAccountFields });

export const adminCreateEmployerSchema = z.object({
  ...adminAccountFields,
  companyName: z.string().trim().min(1),
});

/**
 * Same body as an employer creating a job, plus the employer to create it for.
 * `status` is omitted on purpose: an admin-created job always starts as a
 * DRAFT and is taken live from the job detail page, which is what stamps the
 * dates and runs the match/notification fan-out.
 */
export const adminCreateJobSchema = createJobSchema.omit({ status: true }).extend({
  employerId: z.string().min(1),
});

/**
 * Everything an admin may change on an existing candidate: the account fields
 * they could already edit, plus the profile fields a candidate fills during
 * onboarding — so support can complete a profile for someone who is stuck.
 */
export const adminCandidateProfileSchema = z.object({
  jobRegion: z.string().optional().nullable(),
  agentType: z.string().optional().nullable(),
  availability: z.string().optional().nullable(),
  employmentScope: z.string().optional().nullable(),
  employmentType: z.string().optional().nullable(),
  leadTypes: z.string().optional().nullable(),
  languages: z.string().optional().nullable(),
  candidateBenefitsPerks: z.string().optional().nullable(),
  baseSalaryExpectation: z.number().int().nonnegative().optional().nullable(),
  totalSalaryExpectation: z.number().int().nonnegative().optional().nullable(),
  about: z.string().optional().nullable(),
  achievements: z.string().optional().nullable(),
  educationInstitution: z.string().optional().nullable(),
  educationProgram: z.string().optional().nullable(),
  educationStartYear: z.number().int().optional().nullable(),
  educationEndYear: z.number().int().optional().nullable(),
  certificationIssuer: z.string().optional().nullable(),
  certificationName: z.string().optional().nullable(),
  certificationStartYear: z.number().int().optional().nullable(),
  certificationEndYear: z.number().int().optional().nullable(),
  onboardingCompleted: z.boolean().optional(),
});
