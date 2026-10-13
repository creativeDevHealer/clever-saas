"use client";

import Link from "next/link";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { ArrowDown2, Building, Card, ClipboardTick, DocumentText, Element4, Eye, Message, Notification, Profile2User, SearchNormal, TickCircle, TickSquare, User, UserRemove } from "@/lib/iconsax";
import { X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";

import { clearAllOnboardingStorage } from "@/lib/onboarding-draft";

import { LanguageToggle } from "../../components/LanguageToggle";
import { useMobileNav } from "../../components/MobileNavContext";
import { useSession } from "../../components/SessionProvider";
import { clearCachedJson, primeCachedJson } from "../../components/use-cached-json";
import LoadMoreButton from "../../components/LoadMoreButton";
import HelpTourButton from "../../components/tour/HelpTourButton";

const NOTIFICATIONS_PAGE_SIZE = 20;

type SidebarNotification = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  type: "MATCH_UPDATE" | "APPLICATION" | "MESSAGE" | "EXPIRY" | "REJECTION" | "INVITE";
};

const iconMap: Record<
  SidebarNotification["type"],
  { bg: string; Icon: typeof User }
> = {
  MATCH_UPDATE: { bg: "#14B8A6", Icon: User },
  APPLICATION: { bg: "#3B82F6", Icon: ClipboardTick },
  MESSAGE: { bg: "#3B82F6", Icon: ClipboardTick },
  EXPIRY: { bg: "#F97373", Icon: DocumentText },
  REJECTION: { bg: "#E11D48", Icon: UserRemove },
  INVITE: { bg: "#2146f5", Icon: ClipboardTick },
};

// Where to send the employer when they click a notification of this type.
// Employers receive APPLICATION (new applicant) and MESSAGE (candidate chat);
// the others are defensive defaults in case the API ever fans more types out.
function destinationForEmployerNotification(
  type: SidebarNotification["type"],
): string {
  switch (type) {
    case "APPLICATION":
      return "/dashboard/employer/candidates";
    case "MESSAGE":
      return "/dashboard/employer/messages";
    case "MATCH_UPDATE":
    case "EXPIRY":
    case "REJECTION":
    case "INVITE":
    default:
      return "/dashboard/employer";
  }
}

type PostBuckets = {
  postsTwoWeekOneTime: number;
  postsTwoWeekMonthly: number;
  postsFourWeekOneTime: number;
  postsFourWeekMonthly: number;
};

type SubscriptionBuckets = {
  postsTwoWeekOneTime?: number;
  postsTwoWeekMonthly?: number;
  postsFourWeekOneTime?: number;
  postsFourWeekMonthly?: number;
} | null | undefined;

function toPostBuckets(sub: SubscriptionBuckets): PostBuckets {
  return {
    postsTwoWeekOneTime: sub?.postsTwoWeekOneTime ?? 0,
    postsTwoWeekMonthly: sub?.postsTwoWeekMonthly ?? 0,
    postsFourWeekOneTime: sub?.postsFourWeekOneTime ?? 0,
    postsFourWeekMonthly: sub?.postsFourWeekMonthly ?? 0,
  };
}

/** The layout session already carries the employer profile (with its
 *  subscription) — the same data /api/onboarding/employer returns. */
function sessionEmployerSummary(employer: Record<string, unknown> | null | undefined) {
  if (!employer) return null;
  return {
    buckets: toPostBuckets(employer.subscription as SubscriptionBuckets),
    logoUrl: typeof employer.logoUrl === "string" ? employer.logoUrl : "",
  };
}

function isPlainLeftClick(event: React.MouseEvent) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export default function EmployerSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("employerSidebar");
  const tCommon = useTranslations("common");
  const { open: mobileNavOpen, closeNav } = useMobileNav();
  const session = useSession();
  const sessionSummary = sessionEmployerSummary(session?.employer);
  const cacheUserId = session?.user.id ?? null;

  // `tour` values are the anchors the guided product tour spotlights — see
  // app/dashboard/components/tour/tour-steps.ts.
  const navItems = useMemo(
    () => [
      { id: "ads", label: t("nav.ads"), href: "/dashboard/employer", Icon: Element4, tour: "employer-jobs" },
      {
        id: "candidates",
        label: t("nav.candidates"),
        href: "/dashboard/employer/candidates",
        Icon: Profile2User,
        tour: "employer-candidates",
      },
      {
        id: "search",
        label: t("nav.search"),
        href: "/dashboard/employer/search",
        Icon: SearchNormal,
        tour: "employer-search",
      },
      {
        id: "messages",
        label: t("nav.messages"),
        href: "/dashboard/employer/messages",
        Icon: Message,
        tour: "support-chat",
      },
    ],
    [t],
  );

  const profileMenuItems = useMemo(
    () => [
      { id: "profile", label: t("profileEdit"), tone: "default" as const },
      { id: "logout", label: t("signOut"), tone: "danger" as const },
    ],
    [t],
  );
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [notificationsShouldRender, setNotificationsShouldRender] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<SidebarNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsPage, setNotificationsPage] = useState(1);
  const [notificationsHasMore, setNotificationsHasMore] = useState(false);
  const [loadingMoreNotifications, setLoadingMoreNotifications] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [processingNotificationId, setProcessingNotificationId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState("Employer");
  const [profileEmail, setProfileEmail] = useState("employer@clever.co");
  // Rendered straight from the layout session (no mount fetch); refreshed
  // from the API when `clever-billing-updated` fires.
  const [profileLogoUrl, setProfileLogoUrl] = useState(() => sessionSummary?.logoUrl ?? "");
  const [postBuckets, setPostBuckets] = useState<PostBuckets>(
    () => sessionSummary?.buckets ?? toPostBuckets(null),
  );
  // Sidebar ad-balance widget: one row per duration, total = subscription +
  // one-time.
  const postBalanceRows = useMemo(
    () => [
      {
        id: "twoWeeks",
        label: t("postsAvailableTwoWeeks"),
        oneTime: postBuckets.postsTwoWeekOneTime,
        monthly: postBuckets.postsTwoWeekMonthly,
        total: postBuckets.postsTwoWeekOneTime + postBuckets.postsTwoWeekMonthly,
      },
      {
        id: "fourWeeks",
        label: t("postsAvailableFourWeeks"),
        oneTime: postBuckets.postsFourWeekOneTime,
        monthly: postBuckets.postsFourWeekMonthly,
        total: postBuckets.postsFourWeekOneTime + postBuckets.postsFourWeekMonthly,
      },
    ],
    [postBuckets, t],
  );
  const noPostsAvailable = postBalanceRows.every((row) => row.total === 0);
  const [userId, setUserId] = useState<string | null>(null);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const conversationUnreadChannelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!session) return;
    setProfileName(session.user.fullName ?? "Employer");
    setProfileEmail(session.user.email ?? "employer@clever.co");
    if (session.user.id) setUserId(session.user.id);
    // A new session object (e.g. after router.refresh()) carries fresh
    // balances / logo.
    const summary = sessionEmployerSummary(session.employer);
    if (summary) {
      setPostBuckets(summary.buckets);
      setProfileLogoUrl(summary.logoUrl);
    }
  }, [session]);

  const loadBillingSummary = useCallback(async () => {
    const onboardingResponse = await fetch("/api/onboarding/employer", { cache: "no-store" });
    if (!onboardingResponse.ok) return;

    const onboardingPayload = (await onboardingResponse.json()) as {
      subscription?: {
        postsTwoWeekOneTime?: number;
        postsTwoWeekMonthly?: number;
        postsFourWeekOneTime?: number;
        postsFourWeekMonthly?: number;
      } | null;
      employer?: { logoUrl?: string | null } | null;
    };
    // Share the fresh balance with pages that read this payload from the
    // client cache ("My jobs", profile) so a later visit doesn't start
    // from the stale layout session.
    primeCachedJson(cacheUserId, "/api/onboarding/employer", onboardingPayload);
    setPostBuckets(toPostBuckets(onboardingPayload.subscription));
    setProfileLogoUrl(onboardingPayload.employer?.logoUrl ?? "");
  }, [cacheUserId]);

  // Only needed when the session didn't carry the employer profile.
  const hasSessionEmployer = Boolean(session?.employer);
  useEffect(() => {
    if (hasSessionEmployer) return;
    void loadBillingSummary();
  }, [loadBillingSummary, hasSessionEmployer]);

  // Other pages dispatch `clever-billing-updated` after publishing a
  // job or completing a purchase. We listen for it here so the
  // post-count table + live-jobs tile refresh without a full reload.
  useEffect(() => {
    const handler = () => {
      void loadBillingSummary();
    };
    window.addEventListener("clever-billing-updated", handler);
    return () => window.removeEventListener("clever-billing-updated", handler);
  }, [loadBillingSummary]);

  const fetchUnreadSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/support/unread", { cache: "no-store" });
      if (res.status === 401) return;
      if (!res.ok) return;
      const data = (await res.json()) as { unread?: number };
      setHasUnreadMessages(Number(data.unread ?? 0) > 0);
    } catch {
    }
  }, []);

  useEffect(() => {
    void fetchUnreadSummary();
  }, [fetchUnreadSummary]);

  useEffect(() => {
    const onRead = () => {
      void fetchUnreadSummary();
    };
    window.addEventListener("clever-messaging-read", onRead);
    return () => window.removeEventListener("clever-messaging-read", onRead);
  }, [fetchUnreadSummary]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void fetchUnreadSummary();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [fetchUnreadSummary]);

  useEffect(() => {
    if (pathname?.startsWith("/dashboard/employer/messages")) {
      void fetchUnreadSummary();
    }
  }, [pathname, fetchUnreadSummary]);

  useEffect(() => {
    if (!userId) return;
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel(`sidebar-support-user:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "SupportMessage",
        },
        () => {
          void fetchUnreadSummary();
        },
      )
      .subscribe();
    conversationUnreadChannelRef.current = channel;
    return () => {
      void supabase.removeChannel(channel);
      conversationUnreadChannelRef.current = null;
    };
  }, [userId, fetchUnreadSummary]);

  useEffect(() => {
    if (userId) {
      void loadNotifications(1, false);
    }
  }, [userId]);

  useEffect(() => {
    if (notificationsOpen && userId) {
      void loadNotifications(1, false);
    }
  }, [notificationsOpen, userId]);

  useEffect(() => {
    if (!userId) return;

    const supabase = getSupabaseClient();

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "Notification",
          filter: `userId=eq.${userId}`,
        },
        (payload: any) => {
          if (!payload.new) {
            return;
          }

          const newNotification = payload.new as {
            id: string;
            userId: string;
            title: string;
            body: string;
            type: "MATCH_UPDATE" | "APPLICATION" | "MESSAGE" | "EXPIRY" | "REJECTION";
            createdAt: string;
            readAt: string | null;
          };

          if (newNotification.userId !== userId) {
            return;
          }

          // Mirror the candidate sidebar: surface a toast and bump the
          // unread badge so the bell lights up live. Without the unread
          // increment the dot only appeared after a manual reload.
          toast.info(newNotification.title, {
            description: newNotification.body,
            duration: 5000,
          });

          setNotifications((prev) => {
            const exists = prev.some((n) => n.id === newNotification.id);
            if (exists) {
              return prev;
            }
            if (!newNotification.readAt) {
              setUnreadNotifications((prevCount) => prevCount + 1);
            }
            return [newNotification, ...prev];
          });
        },
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const activeRoute = useMemo(() => {
    if (pathname?.startsWith("/dashboard/employer/candidates")) {
      return "candidates";
    }
    if (pathname?.startsWith("/dashboard/employer/search")) {
      return "search";
    }
    if (pathname?.startsWith("/dashboard/employer/messages")) {
      return "messages";
    }
    if (pathname?.startsWith("/dashboard/employer/billing")) {
      return "billing";
    }
    if (pathname?.startsWith("/dashboard/employer/profile")) {
      return "profile";
    }
    if (pathname === "/dashboard/employer" || pathname === "/dashboard/employer/") {
      return "ads";
    }
    return "ads";
  }, [pathname]);

  // Highlight the clicked nav item immediately instead of when the next
  // page has finished loading. Tied to the pathname it was clicked on, so
  // it falls away by itself once the route actually changes.
  const [pendingNav, setPendingNav] = useState<{ id: string; from: string | null } | null>(null);
  const highlightedRoute =
    pendingNav && pendingNav.from === pathname ? pendingNav.id : activeRoute;


  const loadNotifications = useCallback(async (pageNum: number, append: boolean) => {
    if (append) {
      setLoadingMoreNotifications(true);
    } else {
      setNotificationsLoading(true);
    }
    try {
      const response = await fetch(
        `/api/notifications?page=${pageNum}&pageSize=${NOTIFICATIONS_PAGE_SIZE}`,
        { cache: "no-store" },
      );
      const payload = (await response.json()) as {
        notifications?: SidebarNotification[];
        hasMore?: boolean;
        unreadCount?: number;
      };

      if (response.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!response.ok || !payload.notifications) {
        return;
      }

      setNotifications((prev) =>
        append ? [...prev, ...(payload.notifications ?? [])] : payload.notifications ?? [],
      );
      setNotificationsHasMore(Boolean(payload.hasMore));
      setNotificationsPage(pageNum);
      if (!append && typeof payload.unreadCount === "number") {
        setUnreadNotifications(payload.unreadCount);
      }
    } finally {
      setNotificationsLoading(false);
      setLoadingMoreNotifications(false);
    }
  }, []);

  const handleLoadMoreNotifications = useCallback(() => {
    void loadNotifications(notificationsPage + 1, true);
  }, [loadNotifications, notificationsPage]);

  useEffect(() => {
    if (notificationsOpen) {
      setNotificationsShouldRender(true);
      const timer = setTimeout(() => {
        setNotificationsVisible(true);
      }, 10);
      return () => clearTimeout(timer);
    } else {
      setNotificationsVisible(false);
      const timer = setTimeout(() => {
        setNotificationsShouldRender(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [notificationsOpen]);

  const toggleNotifications = () => {
    setProfileOpen(false);
    setNotificationsOpen((prev) => {
      const next = !prev;
      if (next) {
        void loadNotifications(1, false);
      }
      return next;
    });
  };

  const toggleProfileMenu = () => {
    setNotificationsOpen(false);
    setProfileOpen((prev) => !prev);
  };

  const markNotificationRead = async (id: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    });

    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, readAt: new Date().toISOString() } : item)),
    );
    setUnreadNotifications((prev) => Math.max(0, prev - 1));
  };

  const toggleNotificationRead = async (id: string, isRead: boolean) => {
    if (processingNotificationId) return;

    setProcessingNotificationId(id);
    try {
      if (isRead) {
        await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationId: id, markAsUnread: true }),
        });

        setNotifications((prev) =>
          prev.map((item) => (item.id === id ? { ...item, readAt: null } : item)),
        );
        setUnreadNotifications((prev) => prev + 1);
      } else {
        await markNotificationRead(id);
      }
    } finally {
      setProcessingNotificationId(null);
    }
  };

  const handleViewCandidate = async (notificationId: string) => {
    if (processingNotificationId) return;

    setProcessingNotificationId(notificationId);
    try {
      await markNotificationRead(notificationId);
      setNotificationsOpen(false);
      router.push("/dashboard/employer/candidates");
    } finally {
      setProcessingNotificationId(null);
    }
  };

  const handleProfileAction = async (id: string) => {
    if (id === "profile") {
      router.push("/dashboard/employer/profile");
      setProfileOpen(false);
      return;
    }

    await fetch("/api/auth/logout", { method: "POST" });
    clearAllOnboardingStorage();
    clearCachedJson();
    router.replace("/");
    router.refresh();
  };

  // unreadNotifications is populated from the API's unreadCount (state above).

  return (
    <>
      {/* Mobile backdrop — only when drawer is open on small screens. */}
      <div
        className={`fixed inset-0 z-40 bg-slate-950/55 transition-opacity duration-200 md:hidden ${mobileNavOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        onClick={closeNav}
        aria-hidden
      />
      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-[280px] max-w-[85vw] shrink-0 flex-col border-l border-white/10 bg-[#020617] text-white shadow-2xl transition-transform duration-200 ease-out md:relative md:z-40 md:w-[240px] md:max-w-none md:translate-x-0 md:shadow-none ${mobileNavOpen ? "translate-x-0" : "translate-x-full"
          }`}
        dir="rtl"
        aria-hidden={!mobileNavOpen ? undefined : false}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-start justify-between px-4 mt-4">
            <div className="flex flex-col items-center gap-2">
              <Image
                loading="eager"
                src="/images/logo-white.svg"
                alt="clever."
                width={120}
                height={40}
                className="h-7 w-auto"
              />
              <p className="text-sm text-white/60">{t("portalTitle")}</p>
            </div>
            {/* Close stays up here on mobile: it's where users look to dismiss
                a drawer, and it's the only header control left now that the
                bell + help icons moved down next to the language switch. */}
            <button
              type="button"
              onClick={closeNav}
              aria-label={tCommon("closeMenu")}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-white/80 hover:bg-white/10 cursor-pointer md:hidden"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <nav className="flex-1 min-h-0 space-y-1 overflow-y-auto px-3 py-4 text-right">
            {navItems.map(({ id, label, href, Icon, tour }) => {
              const active = highlightedRoute === id;
              return (
                <Link
                  key={id}
                  href={href}
                  data-tour={tour}
                  onClick={(event) => {
                    if (isPlainLeftClick(event) && id !== activeRoute) {
                      setPendingNav({ id, from: pathname });
                    }
                  }}
                  className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all ${active
                    ? "bg-white/10 text-white font-semibold"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                    }`}
                >
                  {active ? (
                    <span className="absolute right-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-l-full bg-white" />
                  ) : null}
                  <span className="flex-1">{label}</span>
                  <span className="relative inline-flex">
                    <Icon className="h-5 w-5" />
                    {id === "messages" && hasUnreadMessages ? (
                      <span className="absolute -left-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#3b82f6] ring-2 ring-[#020617]" />
                    ) : null}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="flex flex-shrink-0 items-center justify-between gap-2 px-4 pb-3">
            <div className="flex items-center gap-1.5">
              <HelpTourButton className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-white/80 hover:bg-white/10 cursor-pointer" />
              <button
                className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-white/80 hover:bg-white/10 cursor-pointer"
                type="button"
                aria-label={t("notificationsAria")}
                onClick={toggleNotifications}
              >
                <Notification className="h-4 w-4" />
                {unreadNotifications > 0 ? (
                  <span className="absolute right-1.5 top-1 h-2 w-2 rounded-full bg-pink-500" />
                ) : null}
              </button>
            </div>
            <LanguageToggle />
          </div>

          {/* Available job-ad balance. One row per duration with the total
              big and the subscription / one-time split as a quiet footnote,
              so "how many ads can I still publish?" reads at a glance. */}
          <div className="border-t border-white/10 px-4 py-3 space-y-2.5">
            <p className="text-right text-[13px] font-semibold text-white/80">
              {t("postsAvailableTitle")}
            </p>
            {noPostsAvailable ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-3 py-3 text-center">
                <p className="text-sm font-semibold text-white/85">{t("postsNoneAvailable")}</p>
                <p className="mt-0.5 text-xs text-white/50">{t("postsNoneHint")}</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {postBalanceRows.map((row) => {
                  const breakdown = [
                    row.monthly > 0 ? t("postsBreakdownMonthly", { count: row.monthly }) : null,
                    row.oneTime > 0 ? t("postsBreakdownOneTime", { count: row.oneTime }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.06] px-3 py-2"
                    >
                      <div className="min-w-0 text-right">
                        <p className="truncate text-sm font-medium text-white/85">{row.label}</p>
                        {breakdown ? (
                          <p className="truncate text-[11px] text-white/45">{breakdown}</p>
                        ) : null}
                      </div>
                      <span
                        className={`shrink-0 text-2xl font-bold leading-none tabular-nums ${
                          row.total > 0 ? "text-white" : "text-white/30"
                        }`}
                      >
                        {row.total}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <Link
              href="/dashboard/employer/billing"
              data-tour="employer-billing"
              className={`inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2146f5] px-3 text-sm font-semibold text-white transition hover:brightness-110 cursor-pointer ${
                noPostsAvailable ? "py-2.5 shadow-[0_0_0_3px_rgba(33,70,245,0.35)]" : "py-2"
              }`}
            >
              <Card className="h-4 w-4" aria-hidden />
              {t("buyPostsCta")}
            </Link>
          </div>

          <div className="relative border-t border-white/10 p-4">
            <button
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/80 transition-all hover:bg-white/5 cursor-pointer"
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={toggleProfileMenu}
            >
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full ring-2 ring-white/20">
                {profileLogoUrl ? (
                  <img
                    src={profileLogoUrl}
                    alt=""
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                      const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                      if (fallback) fallback.style.display = "flex";
                    }}
                  />
                ) : null}
                <div
                  className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#4f68ff] to-[#8ca5ff] text-white"
                  style={profileLogoUrl ? { display: "none" } : undefined}
                >
                  <Building className="h-[18px] w-[18px]" aria-hidden />
                </div>
              </div>
              <div className="min-w-0 flex-1 text-right">
                <div className="truncate text-white">{profileName}</div>
                <div className="truncate text-xs text-white/60">{profileEmail}</div>
              </div>
              <ArrowDown2
                className={`h-4 w-4 text-white/60 transition-transform ${profileOpen ? "rotate-180" : ""}`}
              />
            </button>

            {profileOpen ? (
              <div
                className="absolute bottom-16 right-4 z-40 w-[200px] overflow-hidden rounded-2xl bg-white py-1 text-right shadow-[0_25px_50px_rgba(15,18,45,0.25)]"
                role="menu"
                dir="rtl"
              >
                {profileMenuItems.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleProfileAction(item.id)}
                    className={`flex w-full items-center justify-start px-4 py-3 text-sm font-semibold transition-colors cursor-pointer hover:bg-slate-100 ${item.tone === "danger" ? "text-[#ff6b6b]" : "text-slate-700"
                      } ${index === 0 ? "" : "border-t border-slate-100"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      {profileOpen ? <div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} /> : null}

      {notificationsShouldRender ? (
        <>
          <div
            className="fixed inset-0 z-40 bg-[#0b0f2d]/60 backdrop-blur-sm transition-opacity duration-300"
            style={{ opacity: notificationsVisible ? 1 : 0 }}
            onClick={() => setNotificationsOpen(false)}
          />
          <aside
            className={`fixed left-0 top-0 z-50 h-screen w-[360px] bg-white shadow-[0_25px_70px_rgba(10,15,40,0.45)] transition-all duration-300 ease-in-out ${notificationsVisible ? "translate-x-0 opacity-100" : "-translate-x-full opacity-0"
              }`}
            dir="rtl"
          >
            <div className="flex h-full flex-col">
              <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200 flex-shrink-0">
                <div className="flex items-center gap-3">
                  <Notification className="h-5 w-5 text-slate-700" />
                  <span className="text-xl text-slate-800">{t("notifications")}</span>
                </div>
                <button
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                {notificationsLoading ? (
                  <div className="space-y-0">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div
                        key={index}
                        className="flex items-start gap-4 border-b border-slate-100 px-5 py-4 animate-pulse"
                        dir="rtl"
                      >
                        <div className="h-10 w-10 rounded-full bg-slate-200 flex-shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-4 w-3/4 rounded bg-slate-200" />
                          <div className="h-3 w-full rounded bg-slate-200" />
                          <div className="h-3 w-1/2 rounded bg-slate-200" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {!notificationsLoading && notifications.length === 0 ? (
                  <div className="px-5 py-5 text-center text-sm text-slate-500">
                    {t("noNotifications")}
                  </div>
                ) : null}

                {!notificationsLoading &&
                  notifications.map((item) => {
                    const { Icon, bg } = iconMap[item.type] ?? {
                      bg: "#64748B",
                      Icon: Notification,
                    };
                    const formattedAt = new Intl.DateTimeFormat("en-GB", {
                      dateStyle: "short",
                      timeStyle: "short",
                    }).format(new Date(item.createdAt));

                    const openNotification = () => {
                      setNotificationsOpen(false);
                      if (!item.readAt) {
                        void markNotificationRead(item.id);
                      }
                      router.push(destinationForEmployerNotification(item.type));
                    };

                    return (
                      <div
                        key={item.id}
                        className="flex items-start gap-4 border-b border-slate-100 px-5 py-4 hover:bg-slate-50 transition-colors"
                        dir="rtl"
                      >
                        <button
                          type="button"
                          onClick={openNotification}
                          className="flex flex-1 min-w-0 items-start gap-4 text-right cursor-pointer"
                        >
                          <div
                            className="flex h-10 w-10 items-center justify-center rounded-full text-white flex-shrink-0"
                            style={{ backgroundColor: bg }}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex-1 text-right min-w-0">
                            <p className="text-[13px] font-semibold text-slate-800">{item.title}</p>
                            <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.body}</p>
                            <p className="mt-2 text-[11px] text-slate-400">{formattedAt}</p>
                          </div>
                        </button>
                        <div className="flex items-center gap-2 self-center flex-shrink-0">
                          {/* <div className="relative group/btn">
                            <button
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-full bg-white border border-slate-200 text-[#2146f5] shadow-sm transition-colors ${processingNotificationId === item.id
                                ? "opacity-50 cursor-not-allowed"
                                : "hover:bg-blue-50 cursor-pointer"
                                }`}
                              type="button"
                              onClick={() => void handleViewCandidate(item.id)}
                              disabled={processingNotificationId === item.id}
                              aria-label="View Candidate"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {processingNotificationId !== item.id ? (
                              <div className="absolute bottom-full left-0 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
                                View Candidate
                                <div className="absolute top-full left-4 -mt-1 border-4 border-transparent border-t-slate-900" />
                              </div>
                            ) : null}
                          </div> */}
                          <div className="relative group/btn">
                            <button
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-full bg-white border border-slate-200 shadow-sm transition-colors ${processingNotificationId === item.id
                                ? "opacity-50 cursor-not-allowed"
                                : "cursor-pointer"
                                } ${item.readAt
                                  ? "text-green-600 hover:bg-green-50"
                                  : "text-slate-600 hover:bg-slate-50"
                                }`}
                              type="button"
                              onClick={() => void toggleNotificationRead(item.id, !!item.readAt)}
                              disabled={processingNotificationId === item.id}
                              aria-label={item.readAt ? t("markAsUnread") : t("markAsRead")}
                            >
                              {item.readAt ? (
                                <TickCircle className="h-3 w-3" />
                              ) : (
                                <TickSquare className="h-3 w-3" />
                              )}
                            </button>
                            {processingNotificationId !== item.id ? (
                              <div className="absolute bottom-full left-0 mb-2 px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-20">
                                {item.readAt ? t("markAsUnread") : t("markAsRead")}
                                <div className="absolute top-full left-4 -mt-1 border-4 border-transparent border-t-slate-900" />
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                {!notificationsLoading ? (
                  <LoadMoreButton
                    onClick={handleLoadMoreNotifications}
                    loading={loadingMoreNotifications}
                    hasMore={notificationsHasMore}
                    className="flex justify-center py-3"
                  />
                ) : null}
              </div>
            </div>
          </aside>
        </>
      ) : null}
    </>
  );
}
