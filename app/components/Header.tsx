"use client";

type HeaderProps = {
  onSignIn?: () => void;
  onSignUp?: () => void;
};

export default function Header({ onSignIn, onSignUp }: HeaderProps) {
  return (
    <header className="flex w-full items-center justify-between px-6 py-8 sm:px-10 lg:px-16">
      <div className="flex items-center gap-4">
        <button
          className="inline-flex h-12 items-center justify-center rounded-xl bg-[#2146f5] px-9 text-base font-semibold text-white shadow-sm"
          onClick={onSignIn}
          type="button"
        >
          <span dir="rtl">התחברות</span>
        </button>
        <button
          className="inline-flex h-12 items-center justify-center rounded-xl border border-[#2146f5] px-9 text-base font-semibold text-[#2146f5]"
          onClick={onSignUp}
          type="button"
        >
          <span dir="rtl">הרשמה</span>
        </button>
      </div>

      <div className="flex items-center gap-8">
        <span className="text-base font-medium text-slate-700" dir="rtl">
          יצירת קשר
        </span>
        <span className="text-3xl font-semibold tracking-tight text-[#0b133a]">
          clever<span className="text-[#2146f5]">.</span>
        </span>
      </div>
    </header>
  );
}
