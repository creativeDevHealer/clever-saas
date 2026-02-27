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

export type EmployerAdsSort = "none" | "newest" | "oldest" | "expiry";

export type EmployerPosting = {
  id: string;
  title: string;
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
  customerTypes: string | null;
  baseSalary: number | null;
  totalSalary: number | null;
  city: string | null;
  positionScope: string | null;
  employmentType: string | null;
  interactionType: string | null;
  description: string | null;
  optionalFieldsJson: string | null;
  mandatoryCount: number;
  missingMandatoryCriteria: string[];
  applicants: number;
  createdAt: string;
  publishedAt: string | null;
  expiresAt: string | null;
  status: EmployerPostingStatus;
};

export type EmployerSubscription = {
  active: boolean;
  planName: string;
  tokens: number;
  durationWeeks: 2 | 4;
  expiresAt: string | null;
};

export const AGENT_LABELS: Record<EmployerAgentType, string> = {
  phone: "Phone Sales",
  frontline: "Frontline",
  hybrid: "Hybrid",
  field: "Field Sales",
  retail_floor: "Retail floor",
  manager: "Manager",
};
