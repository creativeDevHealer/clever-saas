"use client";

import { useEffect, useState, type ReactNode } from "react";

import Footer from "../../components/Footer";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6 py-10">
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
    <div className="flex min-h-screen flex-col bg-white font-sans text-slate-900">
      <LandingPage
        variant={variant}
        onSignIn={() => setActiveDialog("signin")}
        onSignUp={() => setActiveDialog("signup")}
      />
      <Footer />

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
          onBack={() => setActiveDialog(null)}
          onSwitchToSignIn={() => setActiveDialog("signin")}
        />
      </AuthDialog>
    </div>
  );
}
