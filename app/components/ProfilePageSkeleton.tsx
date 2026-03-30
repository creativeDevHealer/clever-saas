"use client";

const skeletonClass = "animate-pulse rounded-lg bg-slate-200";

function SkeletonBar({ className = "" }: { className?: string }) {
  return <div className={`${skeletonClass} h-4 ${className}`} />;
}

function SkeletonInput() {
  return <div className={`${skeletonClass} mt-2 h-10 w-full`} />;
}

function SkeletonSection({
  title,
  subtitle,
  children,
}: {
  title?: boolean;
  subtitle?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {title ? <SkeletonBar className="h-5 w-48" /> : null}
      {subtitle ? <SkeletonBar className="mt-2 h-4 w-72 max-w-full" /> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function CandidateProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 md:py-8" dir="rtl">
      <div className="text-right">
        <SkeletonBar className="h-7 w-24" />
        <SkeletonBar className="mt-2 h-4 w-80 max-w-full" />
      </div>

      <SkeletonSection title subtitle>
        <div className="flex flex-col items-center">
          <div className="h-24 w-24 rounded-full bg-slate-200 animate-pulse" />
          <SkeletonBar className="mt-3 h-3 w-32" />
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i}>
              <SkeletonBar className="h-4 w-20" />
              <SkeletonInput />
            </div>
          ))}
        </div>
      </SkeletonSection>

      <SkeletonSection title subtitle>
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i}>
              <SkeletonBar className="h-4 w-24" />
              <SkeletonInput />
            </div>
          ))}
        </div>
      </SkeletonSection>

      <SkeletonSection title subtitle>
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i}>
              <SkeletonBar className="h-4 w-28" />
              <SkeletonInput />
            </div>
          ))}
        </div>
      </SkeletonSection>

      <SkeletonSection title subtitle>
        <div className="flex justify-between gap-3">
          <SkeletonBar className="h-4 w-32" />
          <SkeletonBar className="h-10 w-40" />
        </div>
        <div className="mt-4 space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-4">
              <SkeletonBar className="h-4 w-36" />
              <SkeletonBar className="mt-1 h-3 w-48" />
              <SkeletonBar className="mt-2 h-3 w-24" />
            </div>
          ))}
        </div>
      </SkeletonSection>

      <div className="flex justify-end gap-3">
        <SkeletonBar className="h-10 w-28" />
      </div>
    </div>
  );
}

export function EmployerProfileSkeleton() {
  return (
    <div className="space-y-6 px-6 py-6 md:px-8 md:py-8" dir="rtl">
      <div className="text-right">
        <SkeletonBar className="h-7 w-24" />
        <SkeletonBar className="mt-2 h-4 w-96 max-w-full" />
      </div>

      <SkeletonSection title subtitle>
        <div className="flex flex-col items-center">
          <div className="h-24 w-24 rounded-full bg-slate-200 animate-pulse" />
          <SkeletonBar className="mt-3 h-3 w-32" />
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i}>
              <SkeletonBar className="h-4 w-24" />
              <SkeletonInput />
            </div>
          ))}
        </div>
        <div className="mt-4">
          <SkeletonBar className="h-4 w-32" />
          <div className={`${skeletonClass} mt-2 min-h-[110px] w-full`} />
        </div>
      </SkeletonSection>

      <SkeletonSection title subtitle>
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i}>
              <SkeletonBar className="h-4 w-28" />
              <SkeletonInput />
            </div>
          ))}
        </div>
      </SkeletonSection>

      <div className="flex justify-end gap-3">
        <SkeletonBar className="h-10 w-28" />
      </div>
    </div>
  );
}
