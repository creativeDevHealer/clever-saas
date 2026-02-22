"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import AuthSocialSection from "./AuthSocialSection";

type SignUpCardProps = {
  onBack?: () => void;
  onSwitchToSignIn?: () => void;
};

export default function SignUpCard({ onBack, onSwitchToSignIn }: SignUpCardProps) {
  const router = useRouter();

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
        <h2 className="text-3xl font-semibold text-slate-800">Create account</h2>
      </div>

      <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
        <span>Already registered?</span>
        <button
          className="font-semibold text-[#2146f5] hover:underline"
          type="button"
          onClick={onSwitchToSignIn}
        >
          Sign in
        </button>
      </div>

      <form
        className="mt-10 flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          router.push("/onboarding");
        }}
      >
        <label className="flex flex-col gap-3 text-sm font-medium text-slate-700">
          <span>Full name</span>
          <input
            type="text"
            required
            placeholder="Jane Doe"
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="flex flex-col gap-3 text-sm font-medium text-slate-700">
          <span>Phone number</span>
          <input
            type="tel"
            required
            placeholder="+972 ..."
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="flex flex-col gap-3 text-sm font-medium text-slate-700">
          <span>Email address</span>
          <input
            type="email"
            required
            placeholder="name@company.com"
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="flex flex-col gap-3 text-sm font-medium text-slate-700">
          <span>Password</span>
          <input
            type="password"
            required
            placeholder="Create password"
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="mt-1 flex items-center gap-3 text-sm text-slate-500">
          <input
            type="checkbox"
            required
            className="h-5 w-5 rounded border-slate-300 accent-[#2146f5]"
          />
          <span>I accept the privacy policy and platform terms</span>
        </label>

        <button
          className="mt-2 h-14 w-full rounded-full bg-[#2146f5] text-base font-semibold text-white"
          type="submit"
        >
          Continue to onboarding
        </button>
      </form>

      <AuthSocialSection title="Or sign up with" />
    </section>
  );
}
