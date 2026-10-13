"use client";

import Link from "next/link";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { ArrowDown2, Briefcase, ClipboardTick, DocumentText, Message, Notification, SearchNormal, Sms, TickCircle, TickSquare, User, UserRemove } from "@/lib/iconsax";
import { X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";

import { clearAllOnboardingStorage } from "@/lib/onboarding-draft";

import { LanguageToggle } from "../../components/LanguageToggle";
import { useMobileNav } from "../../components/MobileNavContext";
import { useSession } from "../../components/SessionProvider";
import { clearCachedJson } from "../../components/use-cached-json";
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
  jobId?: string | null;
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
  INVITE: { bg: "#2146f5", Icon: Sms },
};

// Where to send the candidate when they click a notification of this type.
// Keep these aligned with the API write-paths that create each type — see
// app/api/jobs/[id]/{publish,close,route}, /apply, employer invite/reject,
// employer candidate stage updates.
//
// When the notification carries a `jobId`, we deep-link to the job details
// modal on the appropriate list page using the `?openJob=<id>` convention
// already wired in CandidateJobsGrid + candidate/jobs/page.tsx.
function destinationForCandidateNotification(
  type: SidebarNotification["type"],
  jobId?: string | null,
): string {
  const openParam = jobId ? `&openJob=${encodeURIComponent(jobId)}` : "";
  const openParamFirst = jobId ? `?openJob=${encodeURIComponent(jobId)}` : "";
  switch (type) {
    case "INVITE":
      return `/dashboard/candidate/jobs?mode=invites${openParam}`;
    case "APPLICATION":
    case "REJECTION":
    case "EXPIRY":
      return `/dashboard/candidate/jobs?mode=applied${openParam}`;
    case "MESSAGE":
      return "/dashboard/candidate/messages";
    case "MATCH_UPDATE":
    default:
      // Match notifications point at the recommendations dashboard; open the
      // specific job's details modal if we know which one.
      return `/dashboard/candidate${openParamFirst}`;
  }
}

export default function CandidateSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("candidateSidebar");
  const tCommon = useTranslations("common");
  const { open: mobileNavOpen, closeNav } = useMobileNav();

  // `tour` values are the anchors the guided product tour spotlights — see
  // app/dashboard/components/tour/tour-steps.ts.
  const navItems = useMemo(
    () => [
      { id: "search", label: t("nav.search"), href: "/dashboard/candidate", Icon: SearchNormal, tour: "candidate-jobs" },
      { id: "jobs", label: t("nav.jobs"), href: "/dashboard/candidate/jobs", Icon: Briefcase, tour: "candidate-applications" },
      { id: "profile", label: t("nav.profile"), href: "/dashboard/candidate/profile", Icon: User, tour: "candidate-profile" },
      { id: "messages", label: t("nav.messages"), href: "/dashboard/candidate/messages", Icon: Message, tour: "support-chat" },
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
  const [processingNotificationId, setProcessingNotificationId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState("Candidate");
  const [profileEmail, setProfileEmail] = useState("candidate@clever.co");
  const [profilePhotoUrl, setProfilePhotoUrl] = useState("");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const conversationUnreadChannelRef = useRef<RealtimeChannel | null>(null);

  const session = useSession();

  // Highlight the clicked nav item immediately instead of when the next
  // page has finished loading. Tied to the pathname it was clicked on, so
  // it falls away by itself once the route actually changes.
  const [pendingNavHref, setPendingNavHref] = useState<{ href: string; from: string | null } | null>(
    null,
  );
  const highlightedHref =
    pendingNavHref && pendingNavHref.from === pathname ? pendingNavHref.href : pathname;

  // Pull identity fields from the server-hydrated session instead of firing
  // a per-component /api/auth/me fetch.
  useEffect(() => {
    if (!session) return;
    setProfileName(session.user.fullName ?? "Candidate");
    setProfileEmail(session.user.email ?? "candidate@clever.co");
    if (session.user.id) setUserId(session.user.id);
    const candidate = session.candidate as
      | { id?: string; profilePictureUrl?: string | null }
      | null;
    if (candidate) {
      setProfilePhotoUrl(candidate.profilePictureUrl ?? "");
    }
  }, [session]);

  useEffect(() => {
    void (async () => {
      const notificationsResponse = await fetch(
        `/api/notifications?page=1&pageSize=${NOTIFICATIONS_PAGE_SIZE}`,
        { cache: "no-store" },
      );
      if (notificationsResponse.ok) {
        const payload = (await notificationsResponse.json()) as {
          notifications?: Array<{
            id: string;
            title: string;
            body: string;
            createdAt: string;
            readAt: string | null;
            type: "MATCH_UPDATE" | "APPLICATION" | "MESSAGE" | "EXPIRY" | "REJECTION" | "INVITE";
            jobId?: string | null;
          }>;
          unreadCount?: number;
          hasMore?: boolean;
        };
        const notificationsList = payload.notifications ?? [];
        setUnreadNotifications(payload.unreadCount ?? notificationsList.filter((item) => !item.readAt).length);
        setNotifications(notificationsList);
        setNotificationsHasMore(Boolean(payload.hasMore));
      }
    })();
  }, []);

  const fetchUnreadSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/support/unread", { cache: "no-store" });
      if (res.status === 401) return;
      if (!res.ok) return;
      const data = (await res.json()) as { unread?: number };
      setHasUnreadMessages(Number(data.unread ?? 0) > 0);
    } catch {
      /* ignore */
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
    if (pathname?.startsWith("/dashboard/candidate/messages")) {
      void fetchUnreadSummary();
    }
  }, [pathname, fetchUnreadSummary]);

  useEffect(() => {
    if (!userId) return;
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel(`sidebar-support-candidate:${userId}`)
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

          if (newNotification.type === "MATCH_UPDATE") {
            toast.info(tCommon("newJobPublished"), {
              duration: 5000,
            });
          } else {
            toast.info(newNotification.title, {
              description: newNotification.body,
              duration: 5000,
            });
          }

          setNotifications((prev) => {
            const exists = prev.some((n) => n.id === newNotification.id);
            if (exists) {
              return prev;
            }
            const updated = [newNotification, ...prev];
            setUnreadNotifications((prevCount) => prevCount + 1);
            return updated;
          });
        },
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, tCommon]);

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
      setTimeout(() => {
        setNotificationsVisible(true);
      }, 10);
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

  const handleProfileAction = async (id: string) => {
    if (id === "profile") {
      router.push("/dashboard/candidate/profile");
      setProfileOpen(false);
      return;
    }

    await fetch("/api/auth/logout", { method: "POST" });
    clearAllOnboardingStorage();
    clearCachedJson();
    router.replace("/");
    router.refresh();
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-slate-950/55 transition-opacity duration-200 md:hidden ${mobileNavOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        onClick={closeNav}
        aria-hidden
      />
      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-[280px] max-w-[85vw] shrink-0 flex-col border-l border-white/10 bg-[#020617] text-white shadow-2xl transition-transform duration-200 ease-out md:relative md:z-40 md:w-[230px] md:max-w-none md:translate-x-0 md:shadow-none ${mobileNavOpen ? "translate-x-0" : "translate-x-full"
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
              const active = highlightedHref === href;
              return (
                <Link
                  key={id}
                  href={href}
                  data-tour={tour}
                  onClick={(event) => {
                    if (
                      !event.defaultPrevented &&
                      event.button === 0 &&
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.shiftKey &&
                      !event.altKey &&
                      href !== pathname
                    ) {
                      setPendingNavHref({ href, from: pathname });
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

          <div className="relative border-t border-white/10 p-4">
            <button
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/80 transition-all hover:bg-white/5 cursor-pointer"
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={toggleProfileMenu}
            >
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full ring-2 ring-white/20">
                {profilePhotoUrl ? (
                  <img
                    src={profilePhotoUrl}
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
                  style={profilePhotoUrl ? { display: "none" } : undefined}
                >
                  <User className="h-[18px] w-[18px]" aria-hidden />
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

      {profileOpen ? (
        <div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} />
      ) : null}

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
                      router.push(destinationForCandidateNotification(item.type, item.jobId));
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
