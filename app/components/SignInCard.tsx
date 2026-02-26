"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import AuthSocialSection from "./AuthSocialSection";

type SignInCardProps = {
  onBack?: () => void;
  onSwitchToSignUp?: () => void;
};

export default function SignInCard({ onBack, onSwitchToSignUp }: SignInCardProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        dashboardRoute?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "Sign in failed. Please try again.");
        return;
      }

      router.push(payload.dashboardRoute ?? "/dashboard/candidate");
    } catch {
      setError("Unexpected network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="w-full max-w-[560px] rounded-[36px] border border-slate-100 bg-white p-10 shadow-[0_30px_80px_rgba(15,23,42,0.18)] sm:p-12">
      <div className="flex items-center justify-between gap-3">
        <button
          className="rounded-full p-1 text-slate-500 transition hover:text-slate-700"
          type="button"
          onClick={onBack}
          aria-label="Back"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="text-3xl font-semibold text-slate-800">Sign in</h2>
      </div>

      <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
        <span>No account yet?</span>
        <button
          className="font-semibold text-[#2146f5] hover:underline"
          type="button"
          onClick={onSwitchToSignUp}
        >
          Create one
        </button>
      </div>

      <form
        className="mt-10 flex flex-col gap-6"
        onSubmit={handleSubmit}
      >
        <label className="flex flex-col gap-3 text-sm font-medium text-slate-700">
          <span>Email address</span>
          <input
            type="email"
            required
            placeholder="name@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="flex flex-col gap-3 text-sm font-medium text-slate-700">
          <span>Password</span>
          <input
            type="password"
            required
            placeholder="Enter password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        {error ? (
          <p className="text-sm font-medium text-red-500">{error}</p>
        ) : null}

        <button
          className="mt-2 h-14 w-full rounded-full bg-[#2146f5] text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
          type="submit"
          disabled={submitting}
        >
          {submitting ? "Signing in..." : "Continue"}
        </button>
      </form>

      <AuthSocialSection
        title="Or continue with"
        googleHref="/api/auth/google/start?intent=signin"
      />
    </section>
  );
}
