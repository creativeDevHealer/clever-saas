"use client";

import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";

import AuthSocialSection from "./AuthSocialSection";

type SignUpCardProps = {
  onBack?: () => void;
  onSwitchToSignIn?: () => void;
};

export default function SignUpCard({
  onBack,
  onSwitchToSignIn,
}: SignUpCardProps) {
  const router = useRouter();

  return (
    <section className="w-full max-w-[560px] rounded-[36px] border border-slate-100 bg-white p-10 shadow-[0_30px_80px_rgba(15,23,42,0.18)] sm:p-12">
      <div className="flex items-center justify-end gap-3" dir="ltr">
        <h2 className="text-3xl font-semibold text-slate-800">הרשמה</h2>
        <button
          className="rounded-full p-1 text-slate-500 transition hover:text-slate-700"
          type="button"
          onClick={onBack}
          aria-label="Back"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-end gap-2 text-sm text-slate-500" dir="rtl">
        <span>כבר יש לך חשבון?</span>
        <button
          className="font-semibold text-[#2146f5] hover:underline"
          type="button"
          onClick={onSwitchToSignIn}
        >
          התחבר
        </button>
      </div>

      <form
        className="mt-10 flex flex-col gap-6"
        dir="rtl"
        onSubmit={(event) => {
          event.preventDefault();
          router.push("/onboarding");
        }}
      >
        <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
          <span>שם מלא</span>
          <input
            type="text"
            placeholder="הקלד כאן..."
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-right text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
          <span>מספר נייד</span>
          <input
            type="tel"
            placeholder="הקלד כאן..."
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-right text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
          <span>כתובת אימייל</span>
          <input
            type="email"
            placeholder="הקלד כאן..."
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-right text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
          <span>צור סיסמה</span>
          <input
            type="password"
            placeholder="הכנס סיסמה"
            className="h-14 rounded-2xl bg-[#F6F8FC] px-4 text-right text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
          />
        </label>

        <label className="mt-1 flex items-center justify-end gap-3 text-sm text-slate-500">
          <input
            type="checkbox"
            className="h-5 w-5 rounded border-slate-300 accent-[#2146f5]"
          />
          <span>אני מאשר את תנאי הפרטיות והתקנון</span>
        </label>

        <button
          className="mt-2 h-14 w-full rounded-full bg-[#2146f5] text-base font-semibold text-white"
          type="submit"
        >
          צור חשבון
        </button>
      </form>

      <AuthSocialSection title="או הירשם עם" />
    </section>
  );
}
