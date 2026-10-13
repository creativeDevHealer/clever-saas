"use client";

import { Call, Card, ExportCircle, Sms, Trash, UserRemove } from "@/lib/iconsax";
import { Heart, Loader2, Rocket, UserPlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";
import { rememberAutoPublishIntent } from "@/lib/auto-publish";
import { formatPhoneForDisplay } from "@/lib/phone";
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

import EmployerAdsGrid from "./components/EmployerAdsGrid";
import EmployerAdsToolbar from "./components/EmployerAdsToolbar";
import DashboardToolbarSlot from "../components/DashboardToolbarSlot";
import EmployerJobPostingViewModal from "./components/EmployerJobPostingViewModal";
import BuyPostsDialog from "./components/BuyPostsDialog";
import ConfirmDialog from "../components/ConfirmDialog";
import { useSession } from "../components/SessionProvider";
import { useProductTour } from "../components/tour/ProductTourProvider";
import {
  invalidateCachedJson,
  isCachedJsonFresh,
  peekCachedJson,
  primeCachedJson,
} from "../components/use-cached-json";
import { APPLY_REMINDER_SENT_EVENT, type ApplyReminderSentDetail } from "./components/ApplyReminderButton";
import {
  type EmployerAdsSort,
  type EmployerAgentFilter,
  type EmployerAgentType,
  type EmployerJobPostingPayload,
  type EmployerPosting,
  type EmployerSubscription,
} from "./components/ads-types";

const EmployerJobPostingEditor = dynamic(
  () => import("./components/EmployerJobPostingEditor"),
  {
    ssr: false,
    loading: () => (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0b102c]/55 p-4"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-10 w-10 animate-spin text-white" aria-hidden />
      </div>
    ),
  },
);

const EmployerCandidateProfileModal = dynamic(
  () =>
    import("./components/EmployerCandidateProfileModal").then((m) => m.EmployerCandidateProfileModal),
  {
    ssr: false,
    loading: () => (
      <div
        className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-4"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-10 w-10 animate-spin text-slate-600" aria-hidden />
      </div>
    ),
  },
);

const fallbackSubscription: EmployerSubscription = {
  active: false,
  planName: "Basic",
  tokens: 0,
  durationWeeks: 2,
  expiresAt: null,
};

function mapAgentType(value: string | null | undefined): EmployerAgentType {
  const normalized = value?.toLowerCase().trim() ?? "";

  if (normalized.includes("frontline")) return "frontline";
  if (normalized.includes("retail")) return "retail_floor";
  if (normalized.includes("hybrid")) return "hybrid";
  if (normalized.includes("field")) return "field";
  if (normalized.includes("manager")) return "manager";
  return "phone";
}

function mapStatus(value: string): EmployerPosting["status"] {
  if (value === "LIVE") return "live";
  if (value === "CLOSED") return "closed";
  if (value === "EXPIRED") return "expired";
  if (value === "PENDING_PAYMENT") return "pending_payment";
  return "draft";
}

function getInitials(name: string) {
  const chunks = name.trim().split(/\s+/).filter(Boolean);
  if (chunks.length === 0) return "?";
  return chunks[0].slice(0, 1).toUpperCase();
}

function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden className={className}>
      <path d="M13.601 2.326A7.854 7.854 0 0 0 8.034.0C3.615.0 0 3.615 0 8.034c0 1.404.365 2.773 1.058 3.98L0 16l4.102-1.075a7.987 7.987 0 0 0 3.932 1.01h.003c4.418 0 8.033-3.615 8.034-8.033a7.964 7.964 0 0 0-2.47-5.576zM8.037 14.56a6.544 6.544 0 0 1-3.337-.916l-.24-.144-2.433.638.65-2.374-.157-.245a6.54 6.54 0 0 1-1.007-3.502c.002-3.61 2.94-6.548 6.55-6.548a6.53 6.53 0 0 1 4.63 1.914 6.533 6.533 0 0 1 1.92 4.633c-.003 3.61-2.94 6.547-6.55 6.547zm3.59-4.898c-.197-.099-1.17-.578-1.352-.643-.182-.066-.315-.099-.447.099-.132.197-.512.643-.628.775-.116.132-.231.149-.428.05-.197-.1-.833-.307-1.587-.98-.586-.522-.98-1.166-1.095-1.364-.116-.197-.012-.304.087-.403.09-.089.197-.231.296-.347.099-.116.132-.198.198-.33.066-.132.033-.248-.017-.347-.05-.099-.446-1.077-.611-1.475-.161-.387-.325-.335-.446-.341-.116-.006-.248-.007-.38-.007a.73.73 0 0 0-.528.248c-.182.198-.694.677-.694 1.651 0 .975.71 1.917.809 2.05.099.132 1.395 2.13 3.383 2.987.472.204.84.326 1.127.417.474.151.906.13 1.247.079.38-.056 1.17-.479 1.336-.941.165-.463.165-.86.116-.942-.05-.083-.182-.132-.38-.231z" />
    </svg>
  );
}

type JobApiItem = {
  id: string;
  title: string;
  employer?: { logoUrl?: string | null };
  description?: string | null;
  requiredExperience?: string | null;
  adVisibility?: string | null;
  adDuration?: number | null;
  keyResponsibilities?: string | null;
  minimumRequirements?: string | null;
  jobRegion?: string | null;
  workLocation?: string | null;
  salesInteractionFormat?: string | null;
  employmentScope?: string | null;
  daysWorkingHoursRange?: string | null;
  languagesRequired?: string | null;
  employmentType?: string | null;
  productsServicesSold?: string | null;
  customerTypes?: string | null;
  leadOrigin?: string | null;
  averageTenureSalesReps?: string | null;
  averageDealSize?: number | null;
  baseSalary?: number | null;
  averageTotalCompensation?: number | null;
  hideBaseSalary?: boolean | null;
  hideAverageTotalCompensation?: boolean | null;
  maximumTotalCompensation?: number | null;
  trainingProgramAvailable?: string | null;
  trainingProgramDuration?: string | null;
  salesDepartmentTenure?: string | null;
  salesDepartmentSize?: string | null;
  salesManagerTenure?: string | null;
  companyTenure?: string | null;
  salesMethodology?: string | null;
  salesRepBenefitsPerks?: string | null;
  kpisMeasurements?: string | null;
  coachingRoutineCoachType?: string | null;
  anonymous?: boolean;
  region?: string | null;
  city?: string | null;
  agentType?: string | null;
  availability?: string | null;
  leadTypes?: string | null;
  employmentExtent?: string | null;
  geographicFocus?: string | null;
  languages?: string | null;
  experienceBracket?: string | null;
  totalSalary?: number | null;
  positionScope?: string | null;
  interactionType?: string | null;
  optionalFieldsJson?: string | null;
  mandatoryCriteriaCount: number;
  completenessScore?: number;
  missingMandatoryCriteria?: string[];
  status: "DRAFT" | "PENDING_PAYMENT" | "LIVE" | "CLOSED" | "EXPIRED";
  createdAt: string;
  publishedAt?: string | null;
  expiresAt?: string | null;
  applicantsCount?: number;
  applications?: Array<unknown>;
  applyReminder?: EmployerPosting["applyReminder"];
};

function mapPostingFromApi(job: JobApiItem): EmployerPosting {
  return {
    id: job.id,
    title: job.title,
    iconUrl: job.employer?.logoUrl ?? null,
    description: job.description ?? null,
    requiredExperience: job.requiredExperience ?? job.experienceBracket ?? null,
    adVisibility: job.adVisibility ?? (job.anonymous ? "Anonymous" : "Public"),
    adDuration: job.adDuration ?? null,
    keyResponsibilities: job.keyResponsibilities ?? null,
    minimumRequirements: job.minimumRequirements ?? null,
    jobRegion: job.jobRegion ?? job.region ?? "-",
    workLocation: job.workLocation ?? job.city ?? null,
    salesInteractionFormat: job.salesInteractionFormat ?? job.agentType ?? job.interactionType ?? null,
    employmentScope: job.employmentScope ?? job.employmentExtent ?? null,
    daysWorkingHoursRange: job.daysWorkingHoursRange ?? null,
    languagesRequired: job.languagesRequired ?? job.languages ?? null,
    employmentType: job.employmentType ?? null,
    productsServicesSold: job.productsServicesSold ?? null,
    customerTypes: job.customerTypes ?? null,
    leadOrigin: job.leadOrigin ?? job.leadTypes ?? null,
    averageTenureSalesReps: job.averageTenureSalesReps ?? null,
    averageDealSize: job.averageDealSize ?? null,
    baseSalary: job.baseSalary ?? null,
    averageTotalCompensation: job.averageTotalCompensation ?? job.totalSalary ?? null,
    hideBaseSalary: job.hideBaseSalary ?? null,
    hideAverageTotalCompensation: job.hideAverageTotalCompensation ?? null,
    maximumTotalCompensation: job.maximumTotalCompensation ?? null,
    trainingProgramAvailable: job.trainingProgramAvailable ?? null,
    trainingProgramDuration: job.trainingProgramDuration ?? null,
    salesDepartmentTenure: job.salesDepartmentTenure ?? null,
    salesDepartmentSize: job.salesDepartmentSize ?? null,
    salesManagerTenure: job.salesManagerTenure ?? null,
    companyTenure: job.companyTenure ?? null,
    salesMethodology: job.salesMethodology ?? null,
    salesRepBenefitsPerks: job.salesRepBenefitsPerks ?? null,
    kpisMeasurements: job.kpisMeasurements ?? null,
    coachingRoutineCoachType: job.coachingRoutineCoachType ?? null,
    anonymous: Boolean(job.anonymous),
    region: job.region ?? "-",
    city: job.city ?? null,
    rawAgentType: job.agentType ?? null,
    availability: job.availability ?? null,
    leadTypes: job.leadTypes ?? null,
    employmentExtent: job.employmentExtent ?? null,
    geographicFocus: job.geographicFocus ?? null,
    languages: job.languages ?? null,
    experienceBracket: job.experienceBracket ?? null,
    totalSalary: job.totalSalary ?? null,
    positionScope: job.positionScope ?? null,
    interactionType: job.interactionType ?? null,
    optionalFieldsJson: job.optionalFieldsJson ?? null,
    agentType: mapAgentType(job.agentType),
    mandatoryCount: job.mandatoryCriteriaCount,
    completenessScore: job.completenessScore ?? job.mandatoryCriteriaCount,
    missingMandatoryCriteria: job.missingMandatoryCriteria ?? [],
    applicants: job.applicantsCount ?? job.applications?.length ?? 0,
    createdAt: job.createdAt,
    publishedAt: job.publishedAt ?? null,
    expiresAt: job.expiresAt ?? null,
    status: mapStatus(job.status),
    applyReminder: job.applyReminder ?? null,
    editorMode:
      (job as { editorMode?: string | null }).editorMode?.toUpperCase() === "ADVANCED"
        ? "advanced"
        : (job as { editorMode?: string | null }).editorMode?.toUpperCase() === "REGULAR"
          ? "regular"
          : null,
  };
}

// Client-cache keys (see ../components/use-cached-json). The job list is
// stored already mapped (it's patched locally by realtime updates), under
// a key distinct from the raw `/api/jobs` URL.
const JOBS_CACHE_KEY = "/api/jobs#employer-postings";
const DASHBOARD_STATS_URL = "/api/employer/dashboard-stats";
// Same raw payload the employer profile page / sidebar cache under this URL.
const ONBOARDING_URL = "/api/onboarding/employer";

type DashboardStats = {
  highMatchCandidates: number;
  applicationsReceived: number;
};

type EmployerOnboardingPayload = {
  error?: string;
  employer?: {
    id?: string;
    postingDurationWeeks?: number | null;
    postingPackageSize?: number | null;
  } | null;
  subscription?: {
    active?: boolean;
    planType?: "BASIC" | "PREMIUM";
    tokensRemaining?: number;
    durationWeeks?: number;
    expiresAt?: string | null;
    postsTwoWeekOneTime?: number;
    postsTwoWeekMonthly?: number;
    postsFourWeekOneTime?: number;
    postsFourWeekMonthly?: number;
  } | null;
};

/** The layout session carries the employer profile with its subscription —
 *  the same data GET /api/onboarding/employer returns (Dates not yet
 *  serialized). */
function onboardingFromSession(
  employer: Record<string, unknown> | null | undefined,
): EmployerOnboardingPayload | undefined {
  if (!employer || typeof employer.id !== "string") return undefined;
  const sub = employer.subscription as Record<string, unknown> | null | undefined;
  const expiresAt = sub?.expiresAt;
  return {
    employer: {
      id: employer.id,
      postingDurationWeeks: (employer.postingDurationWeeks as number | null | undefined) ?? null,
      postingPackageSize: (employer.postingPackageSize as number | null | undefined) ?? null,
    },
    subscription: sub
      ? ({
          ...sub,
          expiresAt:
            expiresAt instanceof Date
              ? expiresAt.toISOString()
              : typeof expiresAt === "string"
                ? expiresAt
                : null,
        } as EmployerOnboardingPayload["subscription"])
      : null,
  };
}

function deriveBillingState(payload: EmployerOnboardingPayload) {
  const subscriptionData = payload.subscription;
  const employerData = payload.employer;
  const durationWeeks =
    subscriptionData?.durationWeeks ?? employerData?.postingDurationWeeks ?? 2;
  const packageSize =
    subscriptionData?.tokensRemaining ?? employerData?.postingPackageSize ?? 0;
  return {
    employerId: employerData?.id ?? null,
    subscription: {
      active: Boolean(subscriptionData?.active),
      planName: subscriptionData?.planType === "PREMIUM" ? "Premium" : "Basic",
      tokens: packageSize,
      durationWeeks: durationWeeks === 4 ? 4 : 2,
      expiresAt: subscriptionData?.expiresAt ?? null,
    } satisfies EmployerSubscription,
    postBuckets: {
      twoWeek:
        (subscriptionData?.postsTwoWeekOneTime ?? 0) +
        (subscriptionData?.postsTwoWeekMonthly ?? 0),
      fourWeek:
        (subscriptionData?.postsFourWeekOneTime ?? 0) +
        (subscriptionData?.postsFourWeekMonthly ?? 0),
    },
    // Matches the `postsTwoWeekOneTime` bucket the registration flow seeds
    // with the 2 gifted 2-week ads.
    gifted2wkUnused: subscriptionData?.postsTwoWeekOneTime ?? 0,
  };
}

export default function EmployerDashboard() {
  const tCand = useTranslations("employerCandidates");
  const tAds = useTranslations("employerAds");
  // PRD §4: onboarding → guided tour → free 2-week posting message → create
  // job modal. The gift popup therefore waits until the tour has finished,
  // been skipped, or been established as already-seen.
  const tour = useProductTour();
  const tourSettled = tour ? tour.status === "done" : true;
  const session = useSession();
  const cacheUserId = session?.user.id ?? null;
  // Revisits render the last known data instantly (client cache), first
  // visits seed the plan / ad balance from the layout session; fresh data
  // is then loaded in the background.
  const [seed] = useState(() => {
    const cachedOnboarding = peekCachedJson<EmployerOnboardingPayload>(cacheUserId, ONBOARDING_URL);
    const onboarding = cachedOnboarding ?? onboardingFromSession(session?.employer);
    return {
      postings: peekCachedJson<EmployerPosting[]>(cacheUserId, JOBS_CACHE_KEY),
      stats: peekCachedJson<DashboardStats>(cacheUserId, DASHBOARD_STATS_URL) ?? null,
      billing: onboarding ? deriveBillingState(onboarding) : null,
      // The session snapshot is only trusted until something changes the
      // balance; a cached copy only while it hasn't been invalidated.
      billingNeedsFetch: cachedOnboarding
        ? !isCachedJsonFresh(cacheUserId, ONBOARDING_URL)
        : !onboarding,
    };
  });
  const [postings, setPostings] = useState<EmployerPosting[]>(() => seed.postings ?? []);
  // Set once `postings` holds real data (cache seed or a successful load);
  // from then on every change is written back to the client cache.
  const postingsLoadedRef = useRef(seed.postings !== undefined);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(seed.stats);
  const [needCreditsDialog, setNeedCreditsDialog] = useState<{
    jobId: string;
    durationWeeks: 2 | 4;
  } | null>(null);
  const [subscription, setSubscription] = useState<EmployerSubscription>(
    () => seed.billing?.subscription ?? fallbackSubscription,
  );
  const [postBuckets, setPostBuckets] = useState(
    () => seed.billing?.postBuckets ?? { twoWeek: 0, fourWeek: 0 },
  );
  const [loading, setLoading] = useState(seed.postings === undefined);
  const [submitting, setSubmitting] = useState(false);
  const [employerId, setEmployerId] = useState<string | null>(() => seed.billing?.employerId ?? null);
  // First-arrival welcome popup announcing the 2 gifted 2-week ads. Shown
  // once per browser per employer profile — dismissal is persisted under
  // a profile-id-scoped localStorage key so it doesn't reappear after
  // closing.
  const [welcomeFreeAdsOpen, setWelcomeFreeAdsOpen] = useState(false);
  const applicationChannelRef = useRef<RealtimeChannel | null>(null);

  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState<EmployerAdsSort>("newest");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [showDrafts, setShowDrafts] = useState(true);
  // const [purchaseOpen, setPurchaseOpen] = useState(false); // Commented out - purchase feature skipped
  // const [packagePostings, setPackagePostings] = useState(3); // Commented out - purchase feature skipped
  // const [packageDuration, setPackageDuration] = useState<2 | 4>(2); // Commented out - purchase feature skipped
  const [publishChoice, setPublishChoice] = useState<{
    jobId: string;
    jobTitle: string;
    durationWeeks: 2 | 4;
    availableCount: number;
  } | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [postingToDelete, setPostingToDelete] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"create" | "edit">("create");
  const [editingPostingId, setEditingPostingId] = useState<string | null>(null);
  const [editorError, setEditorError] = useState("");
  const [candidatesModalOpen, setCandidatesModalOpen] = useState(false);
  // Drives the slide animation independently of `candidatesModalOpen`
  // so the drawer can fade/slide out before unmounting.
  const [candidatesDrawerMounted, setCandidatesDrawerMounted] = useState(false);
  const [candidatesDrawerVisible, setCandidatesDrawerVisible] = useState(false);
  const [candidatesModalJobId, setCandidatesModalJobId] = useState<string | null>(null);
  const [candidatesModalJobTitle, setCandidatesModalJobTitle] = useState("");
  const [candidatesModalSource, setCandidatesModalSource] = useState<"matched" | "applied">("matched");
  const [candidatesModalList, setCandidatesModalList] = useState<
    Array<{
      candidateId: string;
      candidateName: string;
      fitPercent: number;
      profilePictureUrl?: string | null;
      experienceMonths?: number | null;
      totalSalaryExpectation?: number | null;
      candidateEmail?: string | null;
      candidatePhone?: string | null;
      rejected?: boolean;
      applied?: boolean;
      invited?: boolean;
      notRelevant?: boolean;
    }>
  >([]);
  const [candidatesModalRefresh, setCandidatesModalRefresh] = useState(0);
  const [candidatesModalLoading, setCandidatesModalLoading] = useState(false);
  const [candidatesModalSubscriptionRequired, setCandidatesModalSubscriptionRequired] = useState(false);
  const [candidateProfileModalOpen, setCandidateProfileModalOpen] = useState(false);
  const [candidateProfileModalCandidateId, setCandidateProfileModalCandidateId] = useState<string | null>(null);
  const [viewPostingId, setViewPostingId] = useState<string | null>(null);
  const [pendingContact, setPendingContact] = useState<{
    kind: "email" | "whatsapp";
    candidateName: string;
    email?: string | null;
    whatsappUrl?: string | null;
  } | null>(null);

  const openCandidateProfileModal = useCallback((candidateId: string) => {
    setCandidateProfileModalCandidateId(candidateId);
    setCandidateProfileModalOpen(true);
  }, []);

  const closeCandidateProfileModal = useCallback(() => {
    setCandidateProfileModalOpen(false);
    setCandidateProfileModalCandidateId(null);
  }, []);

  const openViewCandidates = useCallback((jobId: string, jobTitle: string) => {
    setCandidatesModalJobId(jobId);
    setCandidatesModalJobTitle(jobTitle);
    setCandidatesModalSource("matched");
    setCandidatesModalOpen(true);
  }, []);

  /**
   * Quick toggle the "not relevant" marker on a candidate for the currently
   * open job. Optimistic: flips the local row immediately and reverts on
   * error. Candidate is never notified.
   */
  const toggleCandidateNotRelevantInList = useCallback(
    async (candidateId: string, nextValue: boolean) => {
      if (!candidatesModalJobId) return;
      setCandidatesModalList((prev) =>
        prev.map((c) =>
          c.candidateId === candidateId ? { ...c, notRelevant: nextValue } : c,
        ),
      );
      try {
        const res = await fetch("/api/employer/candidates/not-relevant", {
          method: nextValue ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: candidatesModalJobId, candidateId }),
        });
        if (!res.ok) throw new Error("failed");
      } catch {
        // Revert optimistic change on failure.
        setCandidatesModalList((prev) =>
          prev.map((c) =>
            c.candidateId === candidateId ? { ...c, notRelevant: !nextValue } : c,
          ),
        );
      }
    },
    [candidatesModalJobId],
  );

  const [invitingCandidateId, setInvitingCandidateId] = useState<string | null>(null);
  const inviteCandidateInList = useCallback(
    async (candidateId: string) => {
      if (!candidatesModalJobId || invitingCandidateId) return;
      setInvitingCandidateId(candidateId);
      try {
        const res = await fetch("/api/employer/invites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: candidatesModalJobId, candidateId }),
        });
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        if (!res.ok) {
          toast.error(payload?.error ?? tCand("toastInviteFailed"));
          return;
        }
        toast.success(tCand("toastInviteSent"));
        setCandidatesModalList((prev) =>
          prev.map((c) => (c.candidateId === candidateId ? { ...c, invited: true } : c)),
        );
      } catch {
        toast.error(tCand("toastInviteFailed"));
      } finally {
        setInvitingCandidateId(null);
      }
    },
    [candidatesModalJobId, invitingCandidateId, tCand],
  );

  const closeCandidatesModal = useCallback(() => {
    setCandidatesModalOpen(false);
    setCandidatesModalJobId(null);
    setCandidatesModalJobTitle("");
    setCandidatesModalSource("matched");
    setCandidatesModalList([]);
  }, []);

  const formatExperience = (months: number | null | undefined) => {
    if (!months || months <= 0) return tCand("experienceNone");
    const years = Math.floor(months / 12);
    const roundedYears = Math.max(1, Math.round(months / 12));
    const labelYears = years <= 0 ? roundedYears : years;
    return labelYears === 1
      ? tCand("experienceYear", { n: labelYears })
      : tCand("experienceYears", { n: labelYears });
  };

  const formatCurrency = (amount: number | null | undefined) => {
    if (amount == null || !Number.isFinite(amount) || amount <= 0) return "-";
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: "ILS",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Plan / ad balance from GET /api/onboarding/employer (or the session /
  // cache seed). Also decides whether to show the gifted-ads welcome popup.
  const applyBilling = useCallback((payload: EmployerOnboardingPayload) => {
    const billing = deriveBillingState(payload);
    if (billing.employerId) {
      setEmployerId(billing.employerId);
    }
    setSubscription(billing.subscription);
    setPostBuckets(billing.postBuckets);

    // Show the welcome popup announcing the 2 gifted 2-week ads. Gate
    // on the gift actually being unused and on the employer not having
    // dismissed the notice before.
    if (billing.gifted2wkUnused >= 2 && billing.employerId && typeof window !== "undefined") {
      const dismissKey = `clever-welcome-free-ads:${billing.employerId}`;
      if (!window.localStorage.getItem(dismissKey)) {
        setWelcomeFreeAdsOpen(true);
      }
    }
  }, []);

  /**
   * Loads the job list and the dashboard counters (and, unless
   * `withBilling` is false, the plan / ad balance) in one parallel round
   * trip, and writes the results to the client cache. `background` keeps
   * the current list on screen instead of showing the skeleton.
   */
  const fetchData = useCallback(
    async (options: { withBilling?: boolean; background?: boolean } = {}) => {
      const { withBilling = true, background = false } = options;
      if (!background) setLoading(true);

      try {
        const [jobsResponse, employerResponse, statsResponse] = await Promise.all([
          fetch("/api/jobs", { cache: "no-store" }),
          withBilling ? fetch(ONBOARDING_URL, { cache: "no-store" }) : Promise.resolve(null),
          // Top-of-screen counters: non-critical, never fail the page.
          fetch(DASHBOARD_STATS_URL, { cache: "no-store" }).catch(() => null),
        ]);

        if (jobsResponse.status === 401 || employerResponse?.status === 401) {
          window.location.href = "/";
          return;
        }

        const jobsPayload = (await jobsResponse.json()) as {
          error?: string;
          jobs?: JobApiItem[];
        };

        const employerPayload = employerResponse
          ? ((await employerResponse.json()) as EmployerOnboardingPayload)
          : null;

        if (statsResponse?.ok) {
          try {
            const statsPayload = (await statsResponse.json()) as Partial<DashboardStats>;
            setDashboardStats({
              highMatchCandidates: statsPayload.highMatchCandidates ?? 0,
              applicationsReceived: statsPayload.applicationsReceived ?? 0,
            });
          } catch {
            /* non-critical */
          }
        }

        if (!jobsResponse.ok || !jobsPayload.jobs) {
          toast.error(jobsPayload.error ?? tAds("toastLoadJobsFailed"));
          return;
        }

        if (employerResponse && employerPayload && !employerResponse.ok) {
          toast.error(employerPayload.error ?? tAds("toastLoadSubscriptionFailed"));
          return;
        }

        postingsLoadedRef.current = true;
        setPostings(jobsPayload.jobs.map(mapPostingFromApi));

        if (employerPayload) {
          primeCachedJson(cacheUserId, ONBOARDING_URL, employerPayload);
          applyBilling(employerPayload);
        }
      } catch {
        toast.error(tAds("toastNetworkError"));
      } finally {
        setLoading(false);
      }
    },
    [tAds, cacheUserId, applyBilling],
  );

  // Mount: render the seed (cache / session) immediately and revalidate in
  // the background. The plan / ad balance is only re-fetched when the seed
  // can't be trusted (session data already covers a first visit).
  useEffect(() => {
    if (seed.billing) {
      const onboarding =
        peekCachedJson<EmployerOnboardingPayload>(cacheUserId, ONBOARDING_URL) ??
        onboardingFromSession(session?.employer);
      if (onboarding) applyBilling(onboarding);
    }
    void fetchData({
      withBilling: seed.billingNeedsFetch,
      background: seed.postings !== undefined,
    });
    // Mount-only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Write local changes (fresh loads, realtime applicant counts, reminder
  // state) back to the client cache so a revisit shows them immediately.
  useEffect(() => {
    if (postingsLoadedRef.current) primeCachedJson(cacheUserId, JOBS_CACHE_KEY, postings);
  }, [postings, cacheUserId]);

  useEffect(() => {
    if (dashboardStats) primeCachedJson(cacheUserId, DASHBOARD_STATS_URL, dashboardStats);
  }, [dashboardStats, cacheUserId]);

  // A reminder sent from a job card: keep the posting's reminder summary
  // in sync so the cached list doesn't show the pre-send state on revisit.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<ApplyReminderSentDetail>).detail;
      if (!detail?.jobId) return;
      setPostings((prev) =>
        prev.map((posting) =>
          posting.id === detail.jobId ? { ...posting, applyReminder: detail.summary } : posting,
        ),
      );
    };
    window.addEventListener(APPLY_REMINDER_SENT_EVENT, handler);
    return () => window.removeEventListener(APPLY_REMINDER_SENT_EVENT, handler);
  }, []);

  // Refetch postings when other parts of the app signal that billing
  // (and therefore status) has changed — e.g. an auto-publish kicked off
  // by `BuyPostsDialog` after a successful Stripe payment.
  useEffect(() => {
    const handler = () => {
      void fetchData();
    };
    window.addEventListener("clever-billing-updated", handler);
    return () => window.removeEventListener("clever-billing-updated", handler);
  }, [fetchData]);

  useEffect(() => {
    if (!employerId) return;

    const supabase = getSupabaseClient();

    const channel = supabase
      .channel(`applications:${employerId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "Application",
          filter: `employerId=eq.${employerId}`,
        },
        (payload: any) => {
          if (!payload.new) {
            return;
          }

          const newApplication = payload.new as {
            id: string;
            jobId: string;
            candidateId: string;
            employerId: string;
          };

          if (newApplication.employerId !== employerId) {
            return;
          }

          setPostings((prev) =>
            prev.map((posting) =>
              posting.id === newApplication.jobId
                ? { ...posting, applicants: posting.applicants + 1 }
                : posting
            )
          );
          // The "applications received" counter counts the same rows.
          setDashboardStats((prev) =>
            prev ? { ...prev, applicationsReceived: prev.applicationsReceived + 1 } : prev,
          );
        },
      )
      .subscribe();

    applicationChannelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [employerId]);

  useEffect(() => {
    if (!candidatesModalOpen || !candidatesModalJobId) {
      setCandidatesModalList([]);
      return;
    }
    let active = true;
    setCandidatesModalLoading(true);
    setCandidatesModalSubscriptionRequired(false);
    const url = `/api/employer/candidates?jobId=${encodeURIComponent(candidatesModalJobId)}&source=${encodeURIComponent(candidatesModalSource)}`;
    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const payload = (await res.json().catch(() => null)) as {
          error?: string;
          candidates?: Array<{
            candidateId: string;
            candidateName: string;
            fitPercent: number;
            profilePictureUrl?: string | null;
            experienceMonths?: number | null;
            totalSalaryExpectation?: number | null;
            candidateEmail?: string | null;
            candidatePhone?: string | null;
            rejected?: boolean;
            applied?: boolean;
            invited?: boolean;
            notRelevant?: boolean;
          }>;
        } | null;
        if (!active) return;
        setCandidatesModalLoading(false);
        if (res.status === 402) {
          setCandidatesModalSubscriptionRequired(true);
          setCandidatesModalList([]);
          return;
        }
        if (payload?.candidates) setCandidatesModalList(payload.candidates);
        else setCandidatesModalList([]);
      })
      .catch(() => {
        if (active) setCandidatesModalLoading(false);
        setCandidatesModalList([]);
      });
    return () => {
      active = false;
    };
  }, [candidatesModalOpen, candidatesModalJobId, candidatesModalSource, candidatesModalRefresh]);

  // Drives the candidates drawer's slide-in / slide-out animation. On
  // open: mount immediately, then flip `visible` next frame so the
  // panel transitions from `-translate-x-full` to `translate-x-0`. On
  // close: drop `visible` first, then unmount once the slide-out
  // animation finishes.
  useEffect(() => {
    if (candidatesModalOpen) {
      setCandidatesDrawerMounted(true);
      const raf = requestAnimationFrame(() => setCandidatesDrawerVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setCandidatesDrawerVisible(false);
    const timer = setTimeout(() => setCandidatesDrawerMounted(false), 220);
    return () => clearTimeout(timer);
  }, [candidatesModalOpen]);

  // Checklist deep-link: employer profile's "Post your first ad" item
  // routes here with ?createJob=1. Open the editor once, then strip the
  // param so reloading doesn't reopen it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("createJob") !== "1") return;
    openCreateEditor();
    params.delete("createJob");
    const nextQuery = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("checkout_session");
    const paymentState = params.get("payment");

    if (paymentState === "cancelled") {
      toast.error("Payment was cancelled.");
      params.delete("payment");
      const nextQuery = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`,
      );
      return;
    }

    if (!sessionId) {
      return;
    }

    let stopped = false;

    const pollStatus = async (attempt: number) => {
      if (stopped) return;

      try {
        const response = await fetch(
          `/api/payments/checkout-status?session_id=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        const payload = (await response.json()) as {
          status?: "pending" | "paid" | "failed";
          error?: string;
        };

        if (response.status === 401) {
          window.location.href = "/";
          return;
        }

        if (!response.ok) {
          toast.error(payload.error ?? "Failed to verify payment.");
          return;
        }

        if (payload.status === "paid") {
          // setPurchaseOpen(false); // Commented out - purchase feature skipped
          toast.success("Payment confirmed. Your subscription was updated.");
          params.delete("checkout_session");
          const nextQuery = params.toString();
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`,
          );
          await fetchData();
          return;
        }

        if (payload.status === "failed") {
          toast.error("Payment failed. Please try again.");
          return;
        }

        if (attempt < 20) {
          window.setTimeout(() => {
            void pollStatus(attempt + 1);
          }, 2000);
        } else {
          toast.error("Payment is still processing. Please refresh in a few seconds.");
        }
      } catch {
        toast.error("Failed to verify payment status.");
      }
    };

    void pollStatus(0);

    return () => {
      stopped = true;
    };
  }, [fetchData]);

  const stats = useMemo(() => {
    return {
      total: postings.length,
      live: postings.filter((posting) => posting.status === "live").length,
      pendingPayment: postings.filter((posting) => posting.status === "pending_payment").length,
    };
  }, [postings]);

  const visiblePostings = useMemo(() => {
    const normalizedSearch = searchValue.trim().toLowerCase();

    const filtered = postings.filter((posting) => {
      if (!showDrafts && posting.status === "draft") {
        return false;
      }

      if (agentFilter !== "all" && posting.agentType !== agentFilter) {
        return false;
      }

      if (normalizedSearch.length > 0) {
        const haystack = `${posting.title} ${posting.region}`.toLowerCase();
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }

      return true;
    });

    if (sortValue === "az") {
      return [...filtered].sort((left, right) =>
        (left.title ?? "").localeCompare(right.title ?? "", undefined, { sensitivity: "base" }),
      );
    }

    if (sortValue === "popular") {
      return [...filtered].sort((left, right) => (right.applicants ?? 0) - (left.applicants ?? 0));
    }

    // newest (most recent first)
    return [...filtered].sort((left, right) => {
      const leftTs = (left.publishedAt ?? left.createdAt) ? new Date(left.publishedAt ?? left.createdAt!).getTime() : 0;
      const rightTs = (right.publishedAt ?? right.createdAt) ? new Date(right.publishedAt ?? right.createdAt!).getTime() : 0;
      return rightTs - leftTs;
    });
  }, [postings, searchValue, showDrafts, agentFilter, sortValue]);

  const currentEditingPosting = useMemo(() => {
    if (!editingPostingId) {
      return null;
    }
    return postings.find((posting) => posting.id === editingPostingId) ?? null;
  }, [postings, editingPostingId]);

  const currentViewingPosting = useMemo(() => {
    if (!viewPostingId) return null;
    return postings.find((posting) => posting.id === viewPostingId) ?? null;
  }, [postings, viewPostingId]);

  const runAction = useCallback(
    async (action: () => Promise<void>) => {
      if (submitting) {
        return;
      }

      setSubmitting(true);

      try {
        await action();
      } finally {
        setSubmitting(false);
      }
    },
    [submitting],
  );

  // Other cached screens derived from this employer's jobs (profile
  // checklist job count, candidate pipeline) are marked stale after a job
  // mutation; they refetch on their next visit.
  const invalidateJobDependents = () => {
    invalidateCachedJson("/api/jobs?");
    invalidateCachedJson("/api/employer/candidates");
  };

  const openCreateEditor = () => {
    setEditorMode("create");
    setEditingPostingId(null);
    setEditorError("");
    setEditorOpen(true);
  };

  const openEditEditor = (id: string) => {
    setEditorMode("edit");
    setEditingPostingId(id);
    setEditorError("");
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (submitting) {
      return;
    }
    setEditorOpen(false);
    setEditingPostingId(null);
    setEditorError("");
  };

  const openViewPosting = useCallback((jobId: string) => {
    setViewPostingId(jobId);
  }, []);

  const closeViewPosting = useCallback(() => {
    setViewPostingId(null);
  }, []);

  const savePosting = async (payload: EmployerJobPostingPayload & { status?: "DRAFT" }): Promise<string | null> => {
    if (submitting) {
      return null;
    }

    return new Promise((resolve, reject) => {
      void runAction(async () => {
        setEditorError("");

        const isEdit = editorMode === "edit";
        const postingId = editingPostingId;
        if (isEdit && !postingId) {
          setEditorError("Missing posting id for update.");
          reject(new Error("Missing posting id"));
          return;
        }

        const endpoint = isEdit ? `/api/jobs/${postingId}` : "/api/jobs";
        const method = isEdit ? "PATCH" : "POST";

        const response = await fetch(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const responsePayload = (await response.json()) as {
          error?: string;
          missingMandatoryCriteria?: string[];
          job?: { id: string };
        };

        if (response.status === 401) {
          window.location.href = "/";
          reject(new Error("Unauthorized"));
          return;
        }

        if (!response.ok) {
          const missing = responsePayload.missingMandatoryCriteria;
          const errorMessage =
            missing && missing.length > 0
              ? `${responsePayload.error ?? tAds("toastMissingMandatory")} (${missing.join(", ")})`
              : responsePayload.error ?? tAds("toastSaveFailed");
          toast.error(errorMessage);
          setEditorError(errorMessage);
          reject(new Error(errorMessage));
          return;
        }

        const savedJobId = isEdit ? postingId : (responsePayload as { job?: { id: string } }).job?.id || null;

        if (!isEdit && savedJobId) {
          setEditingPostingId(savedJobId);
        }

        setEditorOpen(false);
        setEditingPostingId(null);
        if (payload.status === "DRAFT") {
          toast.success(isEdit ? tAds("toastSavedAsDraft") : tAds("toastCreatedAsDraft"));
        } else {
          toast.success(isEdit ? tAds("toastUpdated") : tAds("toastCreated"));
        }

        invalidateJobDependents();
        await fetchData();
        resolve(savedJobId);
      });
    });
  };

  const openPublishChoice = useCallback(
    (postingId: string, durationOverride?: 2 | 4) => {
      const posting = postings.find((p) => p.id === postingId);
      const durationWeeks: 2 | 4 =
        durationOverride ?? (posting?.adDuration === 4 ? 4 : 2);
      const availableCount =
        durationWeeks === 4 ? postBuckets.fourWeek : postBuckets.twoWeek;
      setPublishChoice({
        jobId: postingId,
        jobTitle: posting?.title ?? "",
        durationWeeks,
        availableCount,
      });
    },
    [postings, postBuckets],
  );

  const handlePublish = async (postingId: string, durationWeeks?: 2 | 4) => {
    setEditorOpen(false);
    setEditingPostingId(null);
    openPublishChoice(postingId, durationWeeks);
  };

  const deletePosting = (id: string) => {
    setPostingToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDeletePosting = () => {
    if (!postingToDelete) {
      return;
    }

    void runAction(async () => {
      const response = await fetch(`/api/jobs/${postingToDelete}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        toast.error(payload.error ?? tAds("toastDeleteFailed"));
        return;
      }

      setDeleteConfirmOpen(false);
      setPostingToDelete(null);
      toast.success(tAds("toastDeleted"));
      invalidateJobDependents();
      await fetchData();
    });
  };

  const publishPosting = (id: string) => {
    openPublishChoice(id);
  };

  const confirmPublishWithExisting = () => {
    const choice = publishChoice;
    if (!choice) return;

    void runAction(async () => {
      const response = await fetch(`/api/jobs/${choice.jobId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationWeeks: choice.durationWeeks }),
      });

      const payload = (await response.json()) as {
        error?: string;
        reason?: string;
        durationWeeks?: 2 | 4;
        jobId?: string;
        job?: { id?: string; title?: string };
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (response.status === 402 && payload.reason === "insufficient_credits") {
        rememberAutoPublishIntent(choice.jobId, choice.durationWeeks);
        setPublishChoice(null);
        setNeedCreditsDialog({ jobId: choice.jobId, durationWeeks: choice.durationWeeks });
        await fetchData();
        return;
      }

      if (!response.ok) {
        toast.error(payload.error ?? tAds("toastPublishFailed"));
        return;
      }

      const publishedJobId = choice.jobId;
      // Prefer the title from the publish API response — for a brand-new
      // job, our local `postings` cache hasn't been refreshed yet so
      // `choice.jobTitle` may be empty. The response is the source of
      // truth at this moment; fall back to the choice value when present.
      const publishedJobTitle = payload.job?.title?.trim() || choice.jobTitle;
      setPublishChoice(null);
      toast.success(tAds("toastPublished"));
      invalidateJobDependents();
      await fetchData();
      window.dispatchEvent(new Event("clever-billing-updated"));
      // Drop the employer straight into the matched candidates for the
      // job they just published — no extra "View Candidates" click.
      openViewCandidates(publishedJobId, publishedJobTitle);
    });
  };

  const switchToBuyFlow = () => {
    const choice = publishChoice;
    if (!choice) return;
    rememberAutoPublishIntent(choice.jobId, choice.durationWeeks);
    setPublishChoice(null);
    setNeedCreditsDialog({ jobId: choice.jobId, durationWeeks: choice.durationWeeks });
  };

  const renewPosting = (id: string) => {
    publishPosting(id);
  };

  const closePosting = (id: string) => {
    void runAction(async () => {
      const response = await fetch(`/api/jobs/${id}/close`, {
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok) {
        toast.error(payload.error ?? tAds("toastCloseFailed"));
        return;
      }

      toast.success(tAds("toastClosed"));
      invalidateJobDependents();
      await fetchData();
    });
  };

  // const purchasePostings = () => {
  //   void runAction(async () => {
  //     const nextPlanType = packagePostings >= 5 ? "PREMIUM" : "BASIC";
  //     const response = await fetch("/api/payments/checkout", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify({
  //         planType: nextPlanType,
  //         postingPackageSize: packagePostings,
  //         durationWeeks: packageDuration,
  //         context: "dashboard",
  //       }),
  //     });
  //
  //     const payload = (await response.json()) as { error?: string; checkoutUrl?: string };
  //
  //     if (response.status === 401) {
  //       window.location.href = "/";
  //       return;
  //     }
  //
  //     if (!response.ok || !payload.checkoutUrl) {
  //       toast.error(payload.error ?? "Failed to initialize payment.");
  //       return;
  //     }
  //
  //     window.location.href = payload.checkoutUrl;
  //   });
  // }; // Commented out - purchase feature skipped

  return (
    <>
      <DashboardToolbarSlot>
        {/* Dashboard counters rendered inside the toolbar slot, ABOVE
            the search/filter card. Compact inline pills (label - value)
            so the row stays light visually — these are a quick glance,
            not the main focus of the page. */}
        <section
          className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-6 sm:pt-4"
          dir="rtl"
          aria-label={tAds("myJobPostings", { count: stats.total })}
        >
          <div className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">
            <span className="font-medium text-slate-600">{tAds("dashHighMatch")}</span>
            <span className="mx-1 text-slate-400">-</span>
            <span className="font-semibold text-slate-900">{dashboardStats?.highMatchCandidates ?? 0}</span>
          </div>
          <div className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">
            <span className="font-medium text-slate-600">{tAds("dashApplications")}</span>
            <span className="mx-1 text-slate-400">-</span>
            <span className="font-semibold text-slate-900">{dashboardStats?.applicationsReceived ?? 0}</span>
          </div>
        </section>
        <EmployerAdsToolbar
          subscription={subscription}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          sortValue={sortValue}
          onSortChange={setSortValue}
          agentFilter={agentFilter}
          onAgentFilterChange={setAgentFilter}
          showDrafts={showDrafts}
          onShowDraftsChange={setShowDrafts}
          stats={stats}
          onCreateDraft={openCreateEditor}
        // onOpenPurchase={() => setPurchaseOpen(true)} // Commented out - purchase feature skipped
        />
      </DashboardToolbarSlot>

      <EmployerAdsGrid
        postings={visiblePostings}
        loading={loading}
        onDelete={deletePosting}
        onEdit={openEditEditor}
        onPublish={publishPosting}
        onRenew={renewPosting}
        onClose={closePosting}
        onViewCandidates={openViewCandidates}
        onViewPosting={openViewPosting}
        onCreate={openCreateEditor}
      />

      {editorOpen ? (
        <EmployerJobPostingEditor
          key={`${editorMode}-${editingPostingId ?? "new"}`}
          open={editorOpen}
          mode={editorMode}
          initialPosting={editorMode === "edit" ? currentEditingPosting : null}
          submitting={submitting}
          error={editorError}
          onClose={closeEditor}
          onSubmit={savePosting}
          onPublish={handlePublish}
        />
      ) : null}

      {candidatesDrawerMounted && (
        <div
          className={`fixed inset-0 z-50 bg-slate-900/50 transition-opacity duration-200 ease-out ${candidatesDrawerVisible ? "opacity-100" : "opacity-0"
            }`}
          onClick={closeCandidatesModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="candidates-modal-title"
        >
          <div
            className={`fixed inset-y-0 left-0 flex h-full w-full max-w-lg flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 ease-out ${candidatesDrawerVisible ? "translate-x-0" : "-translate-x-full"
              }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4" dir="rtl">
              <div className="min-w-0 flex-1">
                <h2 id="candidates-modal-title" className="text-lg font-semibold text-slate-900 truncate">
                  {tCand("modalTitle", {
                    jobTitle: candidatesModalJobTitle || tCand("modalJobFallback"),
                  })}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeCandidatesModal}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label={tCand("ariaCloseModal")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 px-5 py-4 flex flex-col">
              {/* Brief explanation of what's in this list. The text
                  differs per tab: Recommendations describes the matching
                  + masked-identity rule; Applications describes the
                  already-applied state with full details visible. */}
              <p
                className="mb-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs leading-5 text-slate-600"
                dir="rtl"
              >
                {candidatesModalSource === "applied"
                  ? tCand("modalIntroApplied")
                  : tCand("modalIntro")}
              </p>
              <div className="flex w-full justify-end">
                <div
                  className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1"
                  role="group"
                  aria-label="Candidate list type"
                  dir="rtl"
                >
                  <button
                    type="button"
                    aria-pressed={candidatesModalSource === "matched"}
                    onClick={() => setCandidatesModalSource("matched")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${candidatesModalSource === "matched"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    {tCand("tabSystemRecommendations")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={candidatesModalSource === "applied"}
                    onClick={() => setCandidatesModalSource("applied")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${candidatesModalSource === "applied"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    {tCand("tabApplications")}
                  </button>
                </div>
              </div>
              <div className="mt-2 flex-1 min-h-0 overflow-y-auto">
                {candidatesModalLoading ? (
                  <ul className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <li
                        key={i}
                        dir="rtl"
                        className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.08)] animate-pulse"
                      >
                        <div className="absolute inset-0 bg-gradient-to-l from-slate-50/70 via-white to-white" aria-hidden />
                        <div className="relative flex items-start gap-3 px-4 pt-4 pb-3">
                          <div className="h-11 w-11 shrink-0 rounded-full border border-slate-200 bg-slate-200 shadow-sm" />
                          <div className="min-w-0 flex-1">
                            <div className="h-4 w-36 rounded bg-slate-200" />
                            <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                              <span className="h-5 w-24 rounded-full border border-slate-200 bg-slate-200" />
                              <span className="h-5 w-28 rounded-full border border-slate-200 bg-slate-200" />
                            </div>
                            {candidatesModalSource === "applied" ? (
                              <div className="mt-2 h-3 w-32 rounded bg-slate-200" />
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <div className="h-9 w-9 rounded-full border border-slate-200 bg-slate-200" />
                            <div className="h-9 w-9 rounded-full border border-slate-200 bg-slate-200" />
                            <div className="h-9 w-9 rounded-full border border-slate-200 bg-slate-200" />
                          </div>
                        </div>
                        <div className="relative px-4 pb-4">
                          <div className="h-2 w-full rounded-full bg-slate-200" />
                          <div className="mt-2 h-3 w-20 rounded bg-slate-200" />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : candidatesModalSubscriptionRequired ? (
                  <div
                    className="flex flex-col items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-8 text-center"
                    dir="rtl"
                  >
                    <p className="text-sm font-semibold text-amber-900">
                      {tCand("subscriptionRequiredTitle")}
                    </p>
                    <p className="text-sm text-amber-800">
                      {tCand("subscriptionRequiredBody")}
                    </p>
                    <Link
                      href="/dashboard/employer/billing#subscription"
                      className="inline-flex h-10 items-center rounded-full bg-[#2146f5] px-5 text-sm font-semibold text-white transition hover:brightness-110 cursor-pointer"
                    >
                      {tCand("subscriptionRequiredCta")}
                    </Link>
                  </div>
                ) : candidatesModalList.length === 0 ? (
                  <p className="text-sm text-center text-slate-500 py-6" dir="rtl">
                    {candidatesModalSource === "matched"
                      ? tCand("emptyModalMatched")
                      : tCand("emptyModalApplied")}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {candidatesModalList.map((c) => {
                      const matchPercent = Math.max(0, Math.min(100, c.fitPercent));
                      let circleBorderColor = "#02A391";
                      if (matchPercent <= 33.33) {
                        circleBorderColor = "#FF98BD";
                      } else if (matchPercent <= 66.66) {
                        circleBorderColor = "#FFB561";
                      }
                      return (
                        <li
                          key={c.candidateId}
                          dir="rtl"
                          role="button"
                          tabIndex={0}
                          onClick={() => openCandidateProfileModal(c.candidateId)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              openCandidateProfileModal(c.candidateId);
                            }
                          }}
                          className="group relative cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.08)] transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
                        >
                          <div className="absolute inset-0 bg-gradient-to-l from-slate-50/70 via-white to-white" aria-hidden />
                          <div className="relative flex items-start gap-3 px-4 pt-4 pb-3">
                            <div className="h-11 w-11 shrink-0 rounded-full overflow-hidden border border-slate-200 bg-slate-100 shadow-sm">
                              {c.profilePictureUrl ? (
                                <img
                                  src={c.profilePictureUrl}
                                  alt={c.candidateName}
                                  className="h-full w-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).style.display = "none";
                                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
                                  }}
                                />
                              ) : null}
                              <div
                                className={`h-full w-full rounded-full bg-gradient-to-br from-[#f7b6d2] to-[#a9d7ff] flex items-center justify-center text-sm font-semibold text-slate-700 ${c.profilePictureUrl ? "hidden" : ""}`}
                              >
                                {getInitials(c.candidateName)}
                              </div>
                            </div>

                            <div className="min-w-0 flex-1 text-right">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center justify-start gap-2">
                                    <p className="truncate text-sm font-semibold text-slate-900">{c.candidateName}</p>
                                    {c.rejected ? (
                                      <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                                        {tCand("rejected")}
                                      </span>
                                    ) : null}
                                    {c.notRelevant ? (
                                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                        {tCand("notRelevantBadge")}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="flex shrink-0 flex-col items-end gap-2">
                                  <div className="flex items-center gap-2">
                                    {candidatesModalSource === "matched" ? (
                                      !c.applied ? (
                                        <button
                                          type="button"
                                          disabled={Boolean(c.invited) || invitingCandidateId === c.candidateId}
                                          onClick={(event) => {
                                            event.stopPropagation();
                                            void inviteCandidateInList(c.candidateId);
                                          }}
                                          className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 ${c.invited
                                            ? "bg-slate-100 text-slate-500"
                                            : "bg-[#2146f5] text-white hover:brightness-110 cursor-pointer"
                                            }`}
                                          aria-label={tCand("actionInviteToApply")}
                                          title={c.invited ? tCand("inviteSent") : tCand("actionInviteToApply")}
                                        >
                                          {invitingCandidateId === c.candidateId ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                                          ) : (
                                            <UserPlus className="h-3.5 w-3.5" aria-hidden />
                                          )}
                                          {c.invited ? tCand("inviteSent") : tCand("actionInviteToApply")}
                                        </button>
                                      ) : (
                                        <span className="inline-flex h-9 items-center justify-center rounded-full bg-emerald-100 px-3 text-xs font-semibold text-emerald-800">
                                          {tCand("appliedBadge")}
                                        </span>
                                      )
                                    ) : (
                                      <>
                                        {c.candidatePhone ? (() => {
                                          const waUrl = buildWhatsAppUrl(
                                            c.candidatePhone,
                                            buildWhatsAppMessage({
                                              kind: "postApplication",
                                              candidateFirstName: c.candidateName.split(/\s+/)[0] ?? null,
                                              jobTitle: candidatesModalJobTitle,
                                              jobUrl: candidatesModalJobId
                                                ? `${typeof window !== "undefined" ? window.location.origin : ""}/dashboard/candidate/jobs?openJob=${encodeURIComponent(candidatesModalJobId)}`
                                                : null,
                                            }),
                                          );
                                          if (!waUrl) return null;
                                          return (
                                            <button
                                              type="button"
                                              onClick={(event) => {
                                                event.stopPropagation();
                                                setPendingContact({
                                                  kind: "whatsapp",
                                                  candidateName: c.candidateName,
                                                  whatsappUrl: waUrl,
                                                });
                                              }}
                                              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm hover:bg-emerald-100 cursor-pointer"
                                              aria-label={tCand("actionWhatsApp")}
                                              title={tCand("actionWhatsApp")}
                                            >
                                              <WhatsAppIcon className="h-4 w-4" />
                                            </button>
                                          );
                                        })() : null}
                                        {c.candidateEmail ? (
                                          <button
                                            type="button"
                                            onClick={(event) => {
                                              event.stopPropagation();
                                              setPendingContact({
                                                kind: "email",
                                                candidateName: c.candidateName,
                                                email: c.candidateEmail,
                                              });
                                            }}
                                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 cursor-pointer"
                                            aria-label={tCand("actionSendEmail")}
                                            title={tCand("actionSendEmail")}
                                          >
                                            <Sms className="h-4 w-4" />
                                          </button>
                                        ) : null}
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="mt-2 flex flex-wrap justify-start gap-1.5">
                                <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                  {formatExperience(c.experienceMonths ?? null)}
                                </span>
                                <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                  {tCand("expectedSalary", {
                                    amount: formatCurrency(c.totalSalaryExpectation ?? null),
                                  })}
                                </span>
                                {candidatesModalSource === "applied" && c.candidatePhone ? (
                                  <a
                                    href={`tel:${c.candidatePhone}`}
                                    onClick={(event) => event.stopPropagation()}
                                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                    dir="ltr"
                                  >
                                    <Call className="h-3 w-3" aria-hidden />
                                    {formatPhoneForDisplay(c.candidatePhone)}
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="relative px-4 pb-4">
                            <div className="relative h-2 w-full overflow-visible">
                              <div
                                className="absolute left-0 top-0 h-full bg-[#FF98BD] rounded-full"
                                style={{ width: "calc(33.33% - 2px)" }}
                              />
                              <div
                                className="absolute left-0 top-0 h-full bg-[#FFB561] rounded-full"
                                style={{
                                  left: "calc(33.33% + 2px)",
                                  width: "calc(33.33% - 4px)",
                                }}
                              />
                              <div
                                className="absolute left-0 top-0 h-full bg-[#02A391] rounded-full"
                                style={{
                                  left: "calc(66.66% + 2px)",
                                  width: "calc(33.34% - 2px)",
                                }}
                              />
                              <div
                                className="absolute top-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-white border-2 shadow-md transition-all duration-300 z-10"
                                style={{
                                  left: `calc(${matchPercent}% - 8px)`,
                                  borderColor: circleBorderColor,
                                }}
                              />
                            </div>
                            <div className="mt-2 w-full text-right">
                              <span className="text-xs font-semibold text-slate-700">
                                {tCand("matchPercentInline", { percent: matchPercent })}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {candidateProfileModalOpen && candidateProfileModalCandidateId ? (
        <EmployerCandidateProfileModal
          open={candidateProfileModalOpen}
          onClose={closeCandidateProfileModal}
          candidateId={candidateProfileModalCandidateId}
          overlayZClass="z-[60]"
          jobId={candidatesModalJobId}
          jobTitle={candidatesModalJobTitle}
          onRejectionRecorded={() => setCandidatesModalRefresh((n) => n + 1)}
          variant="drawer"
        />
      ) : null}

      <BuyPostsDialog
        open={needCreditsDialog !== null}
        durationWeeks={needCreditsDialog?.durationWeeks ?? 4}
        onClose={() => setNeedCreditsDialog(null)}
      />

      <ConfirmDialog
        open={pendingContact?.kind === "whatsapp"}
        title={tCand("confirmWhatsappTitle")}
        body={
          pendingContact?.kind === "whatsapp"
            ? tCand("confirmWhatsappBody", { name: pendingContact.candidateName })
            : ""
        }
        confirmLabel={tCand("confirmWhatsappCta")}
        cancelLabel={tCand("confirmCancel")}
        tone="success"
        onConfirm={() => {
          const url = pendingContact?.whatsappUrl ?? null;
          setPendingContact(null);
          if (url) window.open(url, "_blank", "noopener,noreferrer");
        }}
        onCancel={() => setPendingContact(null)}
      />

      <ConfirmDialog
        open={pendingContact?.kind === "email"}
        title={tCand("confirmEmailTitle")}
        body={
          pendingContact?.kind === "email"
            ? tCand("confirmEmailBody", {
                name: pendingContact.candidateName,
                email: pendingContact.email ?? "",
              })
            : ""
        }
        confirmLabel={tCand("confirmEmailCta")}
        cancelLabel={tCand("confirmCancel")}
        onConfirm={() => {
          const email = pendingContact?.email ?? null;
          setPendingContact(null);
          if (email) window.location.href = `mailto:${email}`;
        }}
        onCancel={() => setPendingContact(null)}
      />

      {welcomeFreeAdsOpen && tourSettled ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-free-ads-title"
          onClick={() => {
            setWelcomeFreeAdsOpen(false);
            if (typeof window !== "undefined" && employerId) {
              window.localStorage.setItem(
                `clever-welcome-free-ads:${employerId}`,
                new Date().toISOString(),
              );
            }
          }}
        >
          <div
            className="w-full max-w-[440px] rounded-2xl bg-white p-6 shadow-xl"
            dir="rtl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3
              id="welcome-free-ads-title"
              className="flex items-center gap-2 text-lg font-semibold text-slate-900"
            >
              {tAds("welcomeFreeAdsTitle")}
              <Heart className="h-5 w-5 shrink-0 fill-[#ff4d6d] text-[#ff4d6d]" aria-hidden />
            </h3>
            <p className="mt-3 text-2xl leading-snug text-slate-700">
              {tAds("welcomeFreeAdsBody")}
            </p>
            {/* justify-end = left side in RTL: popup actions sit on the left. */}
            <div className="mt-5 flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setWelcomeFreeAdsOpen(false);
                  if (typeof window !== "undefined" && employerId) {
                    window.localStorage.setItem(
                      `clever-welcome-free-ads:${employerId}`,
                      new Date().toISOString(),
                    );
                  }
                  // Drop the employer straight into job creation so they
                  // don't land on an empty board wondering what to do next.
                  openCreateEditor();
                }}
                className="inline-flex h-10 items-center rounded-full bg-[#2146f5] px-6 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
              >
                {tAds("welcomeFreeAdsCta")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <EmployerJobPostingViewModal
        open={Boolean(currentViewingPosting)}
        posting={currentViewingPosting}
        onClose={closeViewPosting}
        onEdit={(jobId) => {
          closeViewPosting();
          openEditEditor(jobId);
        }}
        onPublish={(jobId) => {
          closeViewPosting();
          publishPosting(jobId);
        }}
      />

      {/* Purchase modal commented out - purchase feature skipped
      {purchaseOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]">
            <h2 className="text-lg font-semibold">Purchase posting package</h2>
            <p className="mt-1 text-sm text-slate-600">
              Jobs go live only after payment through Stripe. Draft postings remain free.
            </p>

            <label className="mt-4 block text-sm font-medium text-slate-700">
              Posting quota
              <select
                value={packagePostings}
                onChange={(event) => setPackagePostings(Number(event.target.value))}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              >
                <option value={3}>3 postings</option>
                <option value={5}>5 postings</option>
                <option value={10}>10 postings</option>
              </select>
            </label>

            <label className="mt-4 block text-sm font-medium text-slate-700">
              Posting duration
              <select
                value={packageDuration}
                onChange={(event) => setPackageDuration(Number(event.target.value) as 2 | 4)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
              >
                <option value={2}>2 weeks</option>
                <option value={4}>4 weeks</option>
              </select>
            </label>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPurchaseOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={purchasePostings}
                disabled={submitting}
                className="rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? "Processing..." : "Proceed to payment"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      */}

      {publishChoice ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]" dir="rtl">
            <div className="flex flex-col items-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-blue-500">
                <Rocket className="h-8 w-8 text-white" />
              </div>
              <h2 className="mt-4 text-center text-lg font-semibold">{tAds("publishChoiceTitle")}</h2>
              <p className="mt-2 text-center text-sm text-slate-600">
                {publishChoice.availableCount > 0
                  ? tAds("publishChoiceBodyAvailable", {
                      count: publishChoice.availableCount,
                      weeks: publishChoice.durationWeeks,
                    })
                  : tAds("publishChoiceBodyEmpty", { weeks: publishChoice.durationWeeks })}
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-2">
              {publishChoice.availableCount > 0 ? (
                <button
                  type="button"
                  onClick={confirmPublishWithExisting}
                  disabled={submitting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2146f5] px-4 py-2 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Rocket className="h-4 w-4" aria-hidden />
                      {tAds("publishChoiceUseExisting")}
                    </>
                  )}
                </button>
              ) : null}
              <button
                type="button"
                onClick={switchToBuyFlow}
                disabled={submitting}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
                  publishChoice.availableCount > 0
                    ? "border border-[#2146f5]/30 bg-white text-[#2146f5] hover:bg-[#2146f5]/5"
                    : "bg-[#2146f5] text-white"
                }`}
              >
                <Card className="h-4 w-4" aria-hidden />
                {tAds("publishChoiceBuyNew")}
              </button>
              <button
                type="button"
                onClick={() => setPublishChoice(null)}
                disabled={submitting}
                className="mt-1 inline-flex min-h-[40px] items-center justify-center rounded-xl px-4 py-2 text-sm font-medium text-slate-500 hover:text-slate-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
              >
                {tAds("publishConfirmCancel")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deleteConfirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b102c]/55 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.35)]" dir="rtl">
            <div className="flex flex-col items-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-red-400 to-pink-500">
                <Trash className="h-8 w-8 text-white" />
              </div>
              <h2 className="mt-4 text-center text-lg font-semibold">{tAds("deleteConfirmTitle")}</h2>
              <p className="mt-2 text-center text-sm text-slate-600">
                {tAds("deleteConfirmBody")}
              </p>
            </div>

            {/* justify-end in RTL = actions on the LEFT (delete leftmost). */}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  setPostingToDelete(null);
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                {tAds("deleteConfirmCancel")}
              </button>
              <button
                type="button"
                onClick={confirmDeletePosting}
                disabled={submitting}
                className="inline-flex min-w-[90px] min-h-[40px] items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  tAds("deleteConfirmCta")
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

    </>
  );
}
