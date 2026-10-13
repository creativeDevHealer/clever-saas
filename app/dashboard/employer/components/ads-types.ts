import type { ApplyReminderSummary } from "@/lib/apply-reminder-rules";

export type EmployerAgentType =
  | "phone"
  | "frontline"
  | "hybrid"
  | "field"
  | "retail_floor"
  | "manager";

export type EmployerAgentFilter = EmployerAgentType | "all";

export type EmployerPostingStatus =
  | "draft"
  | "pending_payment"
  | "live"
  | "closed"
  | "expired";

export type EmployerAdsSort = "newest" | "popular" | "az";

export type EmployerPosting = {
  id: string;
  title: string;
  iconUrl: string | null;
  description: string | null;
  requiredExperience: string | null;
  adVisibility: string | null;
  adDuration: number | null;
  keyResponsibilities: string | null;
  minimumRequirements: string | null;
  jobRegion: string | null;
  workLocation: string | null;
  salesInteractionFormat: string | null;
  employmentScope: string | null;
  daysWorkingHoursRange: string | null;
  languagesRequired: string | null;
  employmentType: string | null;
  productsServicesSold: string | null;
  customerTypes: string | null;
  leadOrigin: string | null;
  averageTenureSalesReps: string | null;
  averageDealSize: number | null;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
  maximumTotalCompensation: number | null;
  hideBaseSalary?: boolean | null;
  hideAverageTotalCompensation?: boolean | null;
  trainingProgramAvailable: string | null;
  trainingProgramDuration: string | null;
  salesDepartmentTenure: string | null;
  salesDepartmentSize: string | null;
  salesManagerTenure: string | null;
  companyTenure: string | null;
  salesMethodology: string | null;
  salesRepBenefitsPerks: string | null;
  kpisMeasurements: string | null;
  coachingRoutineCoachType: string | null;
  anonymous: boolean;
  region: string;
  agentType: EmployerAgentType;
  rawAgentType: string | null;
  availability: string | null;
  leadTypes: string | null;
  employmentExtent: string | null;
  geographicFocus: string | null;
  languages: string | null;
  experienceBracket: string | null;
  totalSalary: number | null;
  city: string | null;
  positionScope: string | null;
  interactionType: string | null;
  optionalFieldsJson: string | null;
  mandatoryCount: number;
  completenessScore: number;
  missingMandatoryCriteria: string[];
  applicants: number;
  createdAt: string;
  publishedAt: string | null;
  expiresAt: string | null;
  status: EmployerPostingStatus;
  editorMode?: "regular" | "advanced" | null;
  /** Apply-reminder usage for this job (live jobs only). */
  applyReminder?: ApplyReminderSummary | null;
};

export type EmployerJobPostingPayload = {
  title: string;
  description: string | null;
  requiredExperience: string | null;
  adVisibility: string | null;
  adDuration: number | null;
  minimumRequirements: string | null;
  jobRegion: string | null;
  salesInteractionFormat: string | null;
  employmentScope: string | null;
  languagesRequired: string | null;
  employmentType: string | null;
  customerTypes: string | null;
  leadOrigin: string | null;
  baseSalary: number | null;
  averageTotalCompensation: number | null;
  hideBaseSalary?: boolean;
  hideAverageTotalCompensation?: boolean;
  keyResponsibilities: string | null;
  workLocation: string | null;
  daysWorkingHoursRange: string | null;
  productsServicesSold: string | null;
  averageTenureSalesReps: string | null;
  averageDealSize: number | null;
  maximumTotalCompensation: number | null;
  trainingProgramAvailable: string | null;
  trainingProgramDuration: string | null;
  salesDepartmentTenure: string | null;
  salesDepartmentSize: string | null;
  salesManagerTenure: string | null;
  companyTenure: string | null;
  salesMethodology: string | null;
  salesRepBenefitsPerks: string | null;
  kpisMeasurements: string | null;
  coachingRoutineCoachType: string | null;
  editorMode?: "REGULAR" | "ADVANCED";
};

export type EmployerSubscription = {
  active: boolean;
  planName: string;
  tokens: number;
  durationWeeks: 2 | 4;
  expiresAt: string | null;
};

export const AGENT_MSG_KEY: Record<EmployerAgentType, `agents.${EmployerAgentType}`> = {
  phone: "agents.phone",
  frontline: "agents.frontline",
  hybrid: "agents.hybrid",
  field: "agents.field",
  retail_floor: "agents.retail_floor",
  manager: "agents.manager",
};
