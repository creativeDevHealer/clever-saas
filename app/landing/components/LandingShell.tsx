"use client";

import { useEffect, useState, type ReactNode } from "react";

import SignInCard from "../../components/SignInCard";
import SignUpCard from "../../components/SignUpCard";
import LandingPage from "./LandingPage";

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
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center">
      <button
        className="absolute inset-0 cursor-default bg-slate-900/45"
        type="button"
        onClick={onClose}
        aria-label="Close dialog"
      />
      <div
        className="relative z-10 w-full max-w-[640px]"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export default function LandingShell({ variant }: LandingShellProps) {
  const [activeDialog, setActiveDialog] = useState<DialogType>(null);
  const authRole = variant === "employer" ? "EMPLOYER" : "CANDIDATE";

  useEffect(() => {
    if (!activeDialog) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveDialog(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeDialog]);

  return (
    <div className="min-h-screen bg-[#060A3A] font-sans text-slate-100">
      <LandingPage
        variant={variant}
        onSignIn={() => setActiveDialog("signin")}
        onSignUp={() => setActiveDialog("signup")}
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
  );
}
