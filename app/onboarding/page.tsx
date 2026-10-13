"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { Building, User } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";

import { readPendingOnboardingRole, setPendingOnboardingRole } from "@/lib/onboarding-draft";
import { parseSignupRoleOrigin, readSignupRoleOrigin } from "@/lib/signup-role-origin";

type OnboardingRole = "employer" | "candidate";

// The default-role sources (sessionStorage, cookie) don't emit change events;
// they're read once per render via `useSyncExternalStore` purely to get a
// hydration-safe client value.
const subscribeNoop = () => () => {};

export default function OnboardingStepOnePage() {
  // `useSearchParams()` is a CSR-only hook. With this route now statically
  // rendered, Next.js requires it to live inside a Suspense boundary so the
  // prerender can bail to client rendering for the dynamic part.
  return (
    <Suspense fallback={<OnboardingStepOneSkeleton />}>
      <OnboardingStepOneContent />
    </Suspense>
  );
}

function OnboardingStepOneSkeleton() {
  return <div className="onboarding-shell min-h-screen bg-[#F7F8FB]" />;
}

function OnboardingStepOneContent() {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleParam = searchParams.get("role");
  const paramRole = parseSignupRoleOrigin(roleParam);
  // Default selection, resolved client-side (sessionStorage / cookie aren't
  // available during SSR — the server snapshot keeps hydration consistent):
  //   1. A role already chosen here this session (user went to step 2 and
  //      came back).
  //   2. `?role=` from the sign-up redirect / auth callback.
  //   3. Cookie set by the landing page the user signed up from (survives
  //      OAuth / email-link redirects that drop the query param).
  //   4. Fallback: candidate.
  const defaultRole = useSyncExternalStore<OnboardingRole>(
    subscribeNoop,
    () => {
      const pending = readPendingOnboardingRole();
      if (pending) return pending === "EMPLOYER" ? "employer" : "candidate";
      return paramRole ?? readSignupRoleOrigin() ?? "candidate";
    },
    () => paramRole ?? "candidate",
  );
  const [chosenRole, setSelectedRole] = useState<OnboardingRole | null>(null);
  const selectedRole = chosenRole ?? defaultRole;

  const roleContent = useMemo(
    () => ({
      employer: {
        title: t("step1.employerTitle"),
        subtitle: t("step1.employerSubtitle"),
        points: [t("step1.employerPoint1"), t("step1.employerPoint2"), t("step1.employerPoint3")],
        nextRoute: "/onboarding/employer/step-2",
        totalSteps: 2,
        Icon: Building,
      },
      candidate: {
        title: t("step1.candidateTitle"),
        subtitle: t("step1.candidateSubtitle"),
        points: [t("step1.candidatePoint1"), t("step1.candidatePoint2"), t("step1.candidatePoint3")],
        nextRoute: "/onboarding/candidate/step-2",
        totalSteps: 4,
        Icon: User,
      },
    }),
    [t],
  );

  const selectedConfig = useMemo(() => roleContent[selectedRole], [roleContent, selectedRole]);

  useEffect(() => {
    router.prefetch("/onboarding/candidate/step-2");
    router.prefetch("/onboarding/employer/step-2");
  }, [router]);

  const [continuing, startContinuing] = useTransition();
  const [goingBack, startGoingBack] = useTransition();
  const navigating = continuing || goingBack;

  const handleContinue = () => {
    setPendingOnboardingRole(selectedRole === "employer" ? "EMPLOYER" : "CANDIDATE");
    startContinuing(() => {
      router.push(selectedConfig.nextRoute);
    });
  };

  const handleBack = () => {
    startGoingBack(() => {
      router.push("/");
    });
  };

  return (
    <div className="onboarding-shell min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row" dir="rtl">
        <section className="onboarding-main-col flex flex-1 flex-col px-4 py-6 sm:px-14 sm:py-10 lg:px-16">
          <div className="flex items-center justify-end">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt={t("common.logoAlt")}
              width={120}
              height={40}
              className="h-8 w-auto"
            />
          </div>

          <div className="onboarding-copy mx-auto mt-16 w-full max-w-[640px] text-center">
            <p className="text-md font-medium uppercase tracking-[0.2em] text-slate-500">
              {t("step1.stepLabel")}
            </p>
            <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">
              {t("step1.title")}
            </h1>
            <p className="mx-auto mt-4 max-w-[520px] text-lg leading-7 text-slate-600">
              {t("step1.subtitle")}
            </p>
          </div>

          <div className="mx-auto mt-10 grid w-full max-w-[640px] gap-5">
            {(Object.keys(roleContent) as OnboardingRole[]).map((role) => {
              const config = roleContent[role];
              const active = role === selectedRole;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setSelectedRole(role)}
                  className={`onboarding-role-card rounded-2xl border bg-white p-6 text-left shadow-[0_12px_35px_rgba(15,23,42,0.08)] transition-all duration-300 ease-out cursor-pointer ${active
                    ? "border-[#2146f5] ring-2 ring-[#2146f5]/15"
                    : "border-slate-200 hover:border-slate-300"
                    }`}
                >
                  <div className="flex items-start gap-4">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${active ? "bg-[#E8EEFF] text-[#2146f5]" : "bg-slate-100 text-slate-600"
                        }`}
                    >
                      <config.Icon className="h-5 w-5" />
                    </span>
                    <div className="text-right">
                      <h2 className="text-xl font-semibold text-slate-900">
                        {config.title}
                      </h2>
                      <p className="mt-1 text-md text-slate-600">{config.subtitle}</p>
                      {/* <ul className="mt-3 space-y-1 text-sm text-slate-600">
                        {config.points.map((point, idx) => (
                          <li key={idx}>- {point}</li>
                        ))}
                      </ul> */}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="onboarding-actions mx-auto mt-10 flex w-full max-w-[640px] justify-end items-center gap-4">
            <button
              type="button"
              disabled={navigating}
              onClick={handleBack}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5] cursor-pointer transition-all duration-200 ease-out hover:bg-[#2146f5]/5 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {goingBack ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t("common.back")}
            </button>
            <button
              type="button"
              disabled={navigating}
              onClick={handleContinue}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer transition-transform duration-200 ease-out hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {continuing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t("common.continue")}
            </button>
          </div>
        </section>

        <aside className="onboarding-aside-col relative hidden min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:min-h-0 lg:self-start">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />

        </aside>
      </div>
    </div>
  );
}
