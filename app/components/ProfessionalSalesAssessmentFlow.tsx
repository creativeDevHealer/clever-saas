"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Award, CheckCircle2, Lock } from "lucide-react";

import SalesAssessmentScoresBreakdown from "@/app/components/SalesAssessmentScoresBreakdown";
import {
  averageProfessionalSalesModelScores,
  PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
  type ProfessionalSalesModelScores,
} from "@/lib/static-professional-sales-assessment";

type Question = {
  questionId: number;
  text: string;
  options: Array<{ optionId: number; text: string }>;
};

type Scores = Record<string, number>;

type ProfessionalSalesAssessmentFlowProps = {
  backHref: string;
  backLabel: string;
  embedded?: boolean;
  secondaryAction?: { href: string; label: string };
};

const pulse = "animate-pulse rounded-lg bg-slate-200";

function AssessmentLoadingSkeleton() {
  return (
    <div
      className="mt-8 space-y-4"
      aria-busy="true"
      aria-label="Loading assessment"
    >
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-right">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className={`${pulse} h-4 w-40 max-w-full`} />
          <div className={`${pulse} h-4 w-28 max-w-full`} />
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full w-2/5 rounded-full bg-slate-200 animate-pulse" />
        </div>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6" dir="rtl">
        <div className={`${pulse} h-4 w-full max-w-md`} />
        <div className={`${pulse} mt-2 h-4 w-11/12 max-w-lg`} />
        <div className="mt-5 space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3"
            >
              <div className="mt-1 h-4 w-4 shrink-0 rounded-full bg-slate-200 animate-pulse" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className={`${pulse} h-3.5 w-full`} />
                <div className={`${pulse} h-3.5 w-4/5 max-w-xl`} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className={`${pulse} h-11 w-28 rounded-full`} />
        <div className="flex flex-wrap gap-3">
          <div className={`${pulse} h-11 w-28 rounded-full`} />
          <div className={`${pulse} h-11 w-28 rounded-full bg-slate-300`} />
        </div>
      </div>
    </div>
  );
}

export default function ProfessionalSalesAssessmentFlow({
  backHref,
  backLabel,
  embedded,
  secondaryAction,
}: ProfessionalSalesAssessmentFlowProps) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("onboarding.assessmentPage");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [scores, setScores] = useState<Scores | null>(null);
  const [averageScore, setAverageScore] = useState<number | null>(null);
  const [passingAveragePercent, setPassingAveragePercent] = useState(
    PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
  );
  const [passed, setPassed] = useState(false);
  const [failedCooldownUntil, setFailedCooldownUntil] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [stepIndex, setStepIndex] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/assessment?locale=${locale}`, { cache: "no-store" });
      const payload = (await response.json()) as {
        error?: string;
        completed?: boolean;
        status?: string;
        questions?: Question[];
        scores?: Scores | null;
        averageScore?: number | null;
        passingAveragePercent?: number;
        retakeAvailableAt?: string | null;
      };
      if (response.status === 401) {
        router.push("/");
        return;
      }
      if (!response.ok || !payload.questions) {
        setError(payload.error ?? t("errorLoad"));
        return;
      }
      setQuestions(payload.questions);
      if (typeof payload.passingAveragePercent === "number") {
        setPassingAveragePercent(payload.passingAveragePercent);
      }
      if (payload.completed && payload.scores) {
        setPassed(true);
        setScores(payload.scores);
        setAverageScore(
          typeof payload.averageScore === "number" ? payload.averageScore : null,
        );
      } else if (payload.status === "FAILED" && payload.scores) {
        const until = payload.retakeAvailableAt ? new Date(payload.retakeAvailableAt) : null;
        const inCooldown = until != null && until.getTime() > Date.now();
        setPassed(false);
        if (inCooldown) {
          setScores(payload.scores);
          setAverageScore(
            typeof payload.averageScore === "number" ? payload.averageScore : null,
          );
          setFailedCooldownUntil(payload.retakeAvailableAt ?? null);
        } else {
          setScores(null);
          setAverageScore(null);
          setFailedCooldownUntil(null);
        }
      } else if (payload.status === "FAILED" && payload.retakeAvailableAt) {
        const until = new Date(payload.retakeAvailableAt);
        if (until.getTime() > Date.now()) {
          setFailedCooldownUntil(payload.retakeAvailableAt);
        }
      }
    } catch {
      setError(t("errorNetworkLoad"));
    } finally {
      setLoading(false);
    }
  }, [locale, router, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setStepIndex(0);
  }, [questions]);

  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);
  const totalSteps = questions.length;
  const currentQuestion = totalSteps > 0 ? questions[stepIndex] : null;
  const isLastStep = totalSteps > 0 && stepIndex === totalSteps - 1;
  const currentAnswered =
    currentQuestion != null && answers[currentQuestion.questionId] != null;
  const progressPercent = totalSteps > 0 ? ((stepIndex + 1) / totalSteps) * 100 : 0;
  const cooldownActive = Boolean(
    failedCooldownUntil && new Date(failedCooldownUntil).getTime() > Date.now(),
  );

  const effectiveAverage = useMemo(() => {
    if (averageScore != null) return averageScore;
    if (!scores) return null;
    return averageProfessionalSalesModelScores(scores as ProfessionalSalesModelScores);
  }, [averageScore, scores]);

  const showFailedResults = Boolean(!passed && scores && cooldownActive);

  const submitAssessment = async () => {
    if (submitting || passed || cooldownActive) return;
    if (questions.length === 0) {
      setError(t("errorQuestionsUnavailable"));
      return;
    }
    if (answeredCount !== questions.length) {
      setError(t("errorAnswerAll"));
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: questions.map((question) => ({
            questionId: question.questionId,
            optionId: answers[question.questionId],
          })),
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        completed?: boolean;
        status?: string;
        scores?: Scores | null;
        averageScore?: number | null;
        passingAveragePercent?: number;
        retakeAvailableAt?: string | null;
      };
      if (response.status === 401) {
        router.push("/");
        return;
      }
      if (response.status === 409) {
        setError(payload.error ?? t("errorLocked"));
        if (payload.retakeAvailableAt) {
          setFailedCooldownUntil(payload.retakeAvailableAt);
        }
        return;
      }
      if (!response.ok) {
        setError(payload.error ?? t("errorSubmit"));
        return;
      }
      if (typeof payload.passingAveragePercent === "number") {
        setPassingAveragePercent(payload.passingAveragePercent);
      }
      if (payload.status === "PASSED" && payload.scores) {
        setPassed(true);
        setScores(payload.scores);
        setAverageScore(
          typeof payload.averageScore === "number" ? payload.averageScore : null,
        );
        setFailedCooldownUntil(null);
        return;
      }
      if (payload.status === "FAILED" && payload.scores) {
        setPassed(false);
        setScores(payload.scores);
        setAverageScore(
          typeof payload.averageScore === "number" ? payload.averageScore : null,
        );
        if (payload.retakeAvailableAt) {
          setFailedCooldownUntil(payload.retakeAvailableAt);
        }
        setError("");
      }
    } catch {
      setError(t("errorNetworkSubmit"));
    } finally {
      setSubmitting(false);
    }
  };

  const outerClass = embedded
    ? "px-6 py-10 md:px-10 md:py-18 text-slate-900"
    : "min-h-screen bg-[#F7F8FB] text-slate-900";
  const innerClass = embedded ? "mx-auto w-full max-w-5xl" : "mx-auto w-full max-w-5xl px-6 py-10 sm:px-10";

  return (
    <div className={outerClass} dir="rtl">
      <div className={innerClass}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-right">
            <h1 className="text-2xl font-semibold">
              {t("title")}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-600">
              {t("subtitleLine1")} <br />
              {t("subtitleLine2")}
            </p>
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        {loading ? (
          <AssessmentLoadingSkeleton />
        ) : passed && scores && effectiveAverage != null ? (
          <>
            <div className="mt-8 rounded-2xl border border-emerald-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-end gap-3 text-emerald-700">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden />
                <span className="text-sm font-semibold">{t("statusPassed")}</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#2146f5]/25 bg-[#eef2ff] px-4 py-3">
                <Award className="h-8 w-8 shrink-0 text-[#2146f5]" aria-hidden />
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900">{t("blueBadgeUnlocked")}</p>
                  <p className="text-xs text-slate-600">
                    {t("blueBadgeHint")}
                  </p>
                </div>
              </div>
              <SalesAssessmentScoresBreakdown
                variant="passed"
                scores={scores}
                averageScore={effectiveAverage}
                passingAveragePercent={passingAveragePercent}
              />
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => router.push(backHref)}
                className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer"
              >
                {backLabel}
              </button>
              {secondaryAction ? (
                <button
                  type="button"
                  onClick={() => router.push(secondaryAction.href)}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
                >
                  {secondaryAction.label}
                </button>
              ) : null}
            </div>
          </>
        ) : showFailedResults && scores && effectiveAverage != null ? (
          <>
            <div className="mt-8 rounded-2xl border border-amber-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-end gap-3 text-amber-800">
                <AlertCircle className="h-5 w-5 shrink-0" aria-hidden />
                <span className="text-sm font-semibold">{t("statusFailed")}</span>
              </div>
              <p className="mt-3 text-right text-sm leading-relaxed text-slate-600">
                {t("failedHint", { percent: passingAveragePercent })}
              </p>
              <SalesAssessmentScoresBreakdown
                variant="failed"
                scores={scores}
                averageScore={effectiveAverage}
                passingAveragePercent={passingAveragePercent}
              />
              {cooldownActive ? (
                <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-right text-sm text-amber-900">
                  <p className="font-semibold">{t("retakeAvailabilityTitle")}</p>
                  <p className="mt-1 text-amber-800">
                    {t("retakeAvailabilityBodyStart")}{" "}
                    {failedCooldownUntil
                      ? new Date(failedCooldownUntil).toLocaleString()
                      : t("retakeAvailabilityFallback")}
                    .
                  </p>
                </div>
              ) : null}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => router.push(backHref)}
                className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer"
              >
                {backLabel}
              </button>
              {secondaryAction ? (
                <button
                  type="button"
                  onClick={() => router.push(secondaryAction.href)}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
                >
                  {secondaryAction.label}
                </button>
              ) : null}
            </div>
          </>
        ) : cooldownActive && !passed && !scores ? (
          <div className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
            <Lock className="h-10 w-10 text-amber-700" aria-hidden />
            <p className="text-sm font-semibold text-amber-900">{t("statusLocked")}</p>
            <p className="max-w-md text-sm text-amber-800">
              {t("lockedHintStart")}{" "}
              {failedCooldownUntil
                ? new Date(failedCooldownUntil).toLocaleString()
                : t("retakeAvailabilityFallback")}
              .
            </p>
            <button
              type="button"
              onClick={() => router.push(backHref)}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer"
            >
              {backLabel}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-8 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-right">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-slate-600">
                    {t("questionLabel")}{" "}
                    <span className="font-semibold text-slate-900">
                      {stepIndex + 1} / {totalSteps}
                    </span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span className="text-slate-500">
                      {t("answeredLabel", { answered: answeredCount, total: totalSteps })}
                    </span>
                  </p>
                </div>
                <div
                  className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                  role="progressbar"
                  aria-valuenow={stepIndex + 1}
                  aria-valuemin={1}
                  aria-valuemax={totalSteps}
                  aria-label={t("progressAria")}
                >
                  <div
                    className="h-full rounded-full bg-[#2146f5] transition-[width] duration-300 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
              {currentQuestion ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6" dir="rtl">
                  <p className="text-sm font-semibold text-slate-900">
                    {currentQuestion.questionId}. {currentQuestion.text}
                  </p>
                  <div className="mt-4 space-y-2">
                    {currentQuestion.options.map((option) => {
                      const checked = answers[currentQuestion.questionId] === option.optionId;
                      return (
                        <label
                          key={option.optionId}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-right text-sm transition ${checked
                            ? "border-[#2146f5] bg-[#EEF2FF]"
                            : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                        >
                          <input
                            type="radio"
                            name={`question-${currentQuestion.questionId}`}
                            checked={checked}
                            onChange={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [currentQuestion.questionId]: option.optionId,
                              }))
                            }
                            className="mt-1 h-4 w-4 border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                          />
                          <span className="leading-6 text-slate-700">{option.text}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => router.push(backHref)}
                className="inline-flex h-11 items-center justify-center rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {backLabel}
              </button>
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  disabled={stepIndex <= 0}
                  className="inline-flex h-11 min-w-[7rem] items-center justify-center rounded-full border border-[#2146f5] px-8 text-sm font-semibold text-[#2146f5] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  {t("previous")}
                </button>
                {isLastStep ? (
                  <button
                    type="button"
                    onClick={submitAssessment}
                    disabled={submitting || cooldownActive || !currentAnswered}
                    className="inline-flex h-11 min-w-[7rem] items-center justify-center rounded-full bg-[#2146f5] px-8 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                  >
                    {submitting ? t("submitting") : t("submit")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStepIndex((i) => Math.min(totalSteps - 1, i + 1))}
                    disabled={!currentAnswered}
                    className="inline-flex h-11 min-w-[7rem] items-center justify-center rounded-full bg-[#2146f5] px-8 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                  >
                    {t("next")}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
