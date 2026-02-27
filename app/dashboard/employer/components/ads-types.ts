export type EmployerAgentType =
  | "phone"
  | "field"
  | "front"
  | "online"
  | "commission";

export type EmployerAgentFilter = EmployerAgentType | "all";

export type EmployerPostingStatus =
  | "draft"
  | "pending_payment"
  | "live"
  | "expired";

export type EmployerAdsSort = "none" | "newest" | "oldest" | "expiry";

export type EmployerPosting = {
  id: string;
  title: string;
  region: string;
  agentType: EmployerAgentType;
  rawAgentType: string | null;
  availability: string | null;
  leadTypes: string | null;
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
  field: "Field Sales",
  front: "In-Person Sales",
  online: "Online Sales",
  commission: "Commission-Only",
};
