import { z } from "zod";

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
  onboardingStep: z.number().min(1).max(4).optional(),
  onboardingCompleted: z.boolean().optional(),
  agentType: z.string().optional().nullable(),
  availability: z.string().optional().nullable(),
  leadTypes: z.string().optional().nullable(),
  baseSalaryExpectation: z.number().int().nonnegative().optional().nullable(),
  totalSalaryExpectation: z.number().int().nonnegative().optional().nullable(),
  region: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  positionScope: z.string().optional().nullable(),
  employmentType: z.string().optional().nullable(),
  interactionType: z.string().optional().nullable(),
  about: z.string().optional().nullable(),
  achievements: z.string().optional().nullable(),
  hideCurrentEmployer: z.boolean().optional(),
  currentEmployerName: z.string().optional().nullable(),
  educationInstitution: z.string().optional().nullable(),
  educationProgram: z.string().optional().nullable(),
  educationStartYear: z.number().int().optional().nullable(),
  educationEndYear: z.number().int().optional().nullable(),
  certificationIssuer: z.string().optional().nullable(),
  certificationName: z.string().optional().nullable(),
  certificationStartYear: z.number().int().optional().nullable(),
  certificationEndYear: z.number().int().optional().nullable(),
  resumeUrl: z.string().optional().nullable(),
  coverLetterUrl: z.string().optional().nullable(),
  otherFileUrl: z.string().optional().nullable(),
  onboardingRole: z.enum(["candidate", "employer"]).optional(),
});

export const employerOnboardingSchema = z.object({
  onboardingCompleted: z.boolean().optional(),
  companyName: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  industry: z.string().optional().nullable(),
  companySize: z.string().optional().nullable(),
  companyDescription: z.string().optional().nullable(),
  companyAnonymous: z.boolean().optional(),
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
  region: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  agentType: z.string().optional().nullable(),
  availability: z.string().optional().nullable(),
  leadTypes: z.string().optional().nullable(),
  baseSalary: z.number().int().nonnegative().optional().nullable(),
  totalSalary: z.number().int().nonnegative().optional().nullable(),
  positionScope: z.string().optional().nullable(),
  employmentType: z.string().optional().nullable(),
  interactionType: z.string().optional().nullable(),
  optionalFieldsJson: z.string().optional().nullable(),
});

export const updateJobSchema = createJobSchema.partial().extend({
  status: z.enum(["DRAFT", "PENDING_PAYMENT", "LIVE", "EXPIRED"]).optional(),
});

export const fullJobPostingSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional().nullable(),
  agentType: z.string().min(1),
  availability: z.string().min(1),
  leadTypes: z.string().min(1),
  baseSalary: z.number().int().nonnegative(),
  totalSalary: z.number().int().nonnegative(),
  region: z.string().min(1),
  city: z.string().min(1),
  positionScope: z.string().min(1),
  employmentType: z.string().min(1),
  interactionType: z.string().min(1),
  optionalFieldsJson: z.string().optional().nullable(),
});

export const applyJobSchema = z.object({
  note: z.string().max(1000).optional().nullable(),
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
  availability: z.string().optional(),
  minSalary: z.coerce.number().int().nonnegative().optional(),
  maxSalary: z.coerce.number().int().nonnegative().optional(),
});

export const createConversationSchema = z.object({
  candidateId: z.string().min(1),
  jobId: z.string().optional().nullable(),
  initialMessage: z.string().min(1).max(1000),
});

export const messageSchema = z.object({
  body: z.string().min(1).max(2000),
});

export const assessmentSubmissionSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.number().int().positive(),
        optionId: z.number().int().positive(),
      }),
    )
    .min(1),
});

export const favoriteCandidateSchema = z.object({
  candidateId: z.string().min(1),
});
