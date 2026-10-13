"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useState, type ReactNode } from "react";

import { LandingI18nProvider } from "../../components/LandingI18nProvider";
import SignInCard from "../../components/SignInCard";
import SignUpCard from "../../components/SignUpCard";
import AuthErrorBanner from "./AuthErrorBanner";
import LandingPage from "./LandingPage";
import { rememberSignupRoleOrigin, type SignupRoleOrigin } from "@/lib/signup-role-origin";

type DialogType = "signin" | "signup" | null;

type AuthDialogProps = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
};

type LandingShellProps = {
  variant: "candidate" | "employer";
};

function AuthDialog({ open, onClose, children }: AuthDialogProps) {
  const t = useTranslations("authModal");
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- dialog mount / animation sequence
      setShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [open]);

  if (!shouldRender) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        className={`absolute inset-0 cursor-default bg-slate-900/45 transition-opacity duration-300 ${isVisible ? "opacity-100" : "opacity-0"
          }`}
        type="button"
        onClick={onClose}
        aria-label={t("closeDialog")}
      />
      <div
        className={`relative z-10 w-full max-w-[640px] transition-all duration-300 ${isVisible
          ? "translate-y-0 scale-100 opacity-100"
          : "translate-y-4 scale-95 opacity-0"
          }`}
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        {/*
          Explicit close affordance — testers expected an X icon and were
          surprised to find dismissal only worked by clicking the backdrop.
          Positioned at the logical inline-end so it lands top-right in LTR
          and top-left in RTL.
        */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t("closeDialog")}
          className="absolute end-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-[0_2px_6px_rgba(15,23,42,0.18)] transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
        {children}
      </div>
    </div>
  );
}

export default function LandingShell({ variant }: LandingShellProps) {
  const [activeDialog, setActiveDialog] = useState<DialogType>(null);
  // The role the visitor is signing up as. Defaults to the landing variant
  // and follows the landing page's candidate/employer toggle when a sign-up
  // CTA is clicked.
  const [signUpRole, setSignUpRole] = useState<SignupRoleOrigin>(variant);
  const authRole = signUpRole === "employer" ? "EMPLOYER" : "CANDIDATE";

  // Remember which landing the visitor came from so the onboarding role
  // picker can preselect it — also after Google OAuth / email-link redirects,
  // which don't carry our `?role=` param. Covers sign-in → "switch to sign up"
  // and OAuth started from the sign-in card too.
  useEffect(() => {
    rememberSignupRoleOrigin(variant);
  }, [variant]);

  const handleSignUp = (landingRole: "agent" | "business") => {
    const role: SignupRoleOrigin = landingRole === "business" ? "employer" : "candidate";
    setSignUpRole(role);
    rememberSignupRoleOrigin(role);
    setActiveDialog("signup");
  };

  useEffect(() => {
    if (!activeDialog) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveDialog(null);
      }
    };

    document.body.style.overflow = "hidden";

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [activeDialog]);

  return (
    <LandingI18nProvider>
      <div className="min-h-screen bg-[#060A3A] font-sans text-slate-100">
        {/* Wrapped in Suspense because AuthErrorBanner calls
            `useSearchParams()`, which forces the nearest Suspense boundary
            to bail out of static prerendering. Isolating it here means the
            rest of the landing page can still be prerendered. */}
        <Suspense fallback={null}>
          <AuthErrorBanner />
        </Suspense>
        <LandingPage
          variant={variant}
          onSignIn={() => setActiveDialog("signin")}
          onSignUp={handleSignUp}
        />

        <AuthDialog
          open={activeDialog === "signin"}
          onClose={() => setActiveDialog(null)}
        >
          <SignInCard
            onBack={() => setActiveDialog(null)}
            onSwitchToSignUp={() => setActiveDialog("signup")}
          />
        </AuthDialog>
        <AuthDialog
          open={activeDialog === "signup"}
          onClose={() => setActiveDialog(null)}
        >
          <SignUpCard
            role={authRole}
            onBack={() => setActiveDialog(null)}
            onSwitchToSignIn={() => setActiveDialog("signin")}
          />
        </AuthDialog>
      </div>
    </LandingI18nProvider>
  );
}
