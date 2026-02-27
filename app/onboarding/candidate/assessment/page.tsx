"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

type AssessmentQuestion = {
  questionId: number;
  text: string;
  options: Array<{
    optionId: number;
    text: string;
  }>;
};

type AssessmentScores = {
  confidenceScore: number;
  objectionHandlingScore: number;
  proactivityScore: number;
  resilienceScore: number;
  communicationScore: number;
  processDisciplineScore: number;
  learningAgilityScore: number;
  empathyScore: number;
  assertivenessScore: number;
};

export default function CandidateAssessmentPage() {
  const router = useRouter();
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [scores, setScores] = useState<AssessmentScores | null>(null);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadAssessment = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/assessment", { cache: "no-store" });
        const payload = (await response.json()) as {
          error?: string;
          completed?: boolean;
          questions?: AssessmentQuestion[];
          scores?: AssessmentScores | null;
        };

        if (!active) {
          return;
        }

        if (response.status === 401) {
          router.push("/");
          return;
        }

        if (!response.ok || !payload.questions) {
          setError(payload.error ?? "Failed to load assessment.");
          return;
        }

        setQuestions(payload.questions);
        setCompleted(Boolean(payload.completed));
        setScores(payload.scores ?? null);
      } catch {
        if (!active) {
          return;
        }
        setError("Unexpected network error while loading assessment.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadAssessment();

    return () => {
      active = false;
    };
  }, [router]);

  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);

  const submitAssessment = async () => {
    if (submitting || completed) {
      return;
    }

    if (questions.length === 0) {
      setError("Assessment questions are not available.");
      return;
    }

    if (answeredCount !== questions.length) {
      setError("Please answer all questions before submitting.");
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
        scores?: AssessmentScores;
      };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok || !payload.completed || !payload.scores) {
        setError(payload.error ?? "Failed to submit assessment.");
        return;
      }

      setCompleted(true);
      setScores(payload.scores);
    } catch {
      setError("Unexpected network error while submitting assessment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="mx-auto w-full max-w-5xl px-6 py-10 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => router.push("/onboarding/candidate/step-3")}
            className="inline-flex h-10 items-center justify-center rounded-full border border-[#2146f5] px-6 text-sm font-semibold text-[#2146f5]"
          >
            Back to step 3
          </button>
          <div className="text-right">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Optional assessment
            </p>
            <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
              Professional sales assessment
            </h1>
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            Loading assessment...
          </div>
        ) : (
          <>
            {completed ? (
              <div className="mt-8 rounded-2xl border border-emerald-200 bg-white p-6">
                <div className="flex items-center justify-end gap-2 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="text-sm font-semibold">
                    Assessment completed (one-time)
                  </span>
                </div>

                {scores ? (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {Object.entries(scores).map(([key, value]) => (
                      <div
                        key={key}
                        className="rounded-xl border border-slate-200 bg-[#F7F9FF] px-4 py-3 text-right"
                      >
                        <p className="text-xs text-slate-500">{key}</p>
                        <p className="mt-1 text-lg font-semibold text-slate-900">{value}%</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-8 space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-right">
                  <p className="text-sm text-slate-600">
                    Questions answered:{" "}
                    <span className="font-semibold text-slate-900">
                      {answeredCount}/{questions.length}
                    </span>
                  </p>
                </div>

                {questions.map((question) => (
                  <div
                    key={question.questionId}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                    dir="rtl"
                  >
                    <p className="text-sm font-semibold text-slate-900">
                      {question.questionId}. {question.text}
                    </p>
                    <div className="mt-4 space-y-2">
                      {question.options.map((option) => {
                        const checked = answers[question.questionId] === option.optionId;
                        return (
                          <label
                            key={option.optionId}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-right text-sm transition ${
                              checked
                                ? "border-[#2146f5] bg-[#EEF2FF]"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`question-${question.questionId}`}
                              checked={checked}
                              onChange={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [question.questionId]: option.optionId,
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
                ))}
              </div>
            )}

            <div className="mt-8 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => router.push("/onboarding/candidate/step-3")}
                className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
              >
                Return
              </button>
              {!completed ? (
                <button
                  type="button"
                  onClick={submitAssessment}
                  disabled={submitting}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {submitting ? "Submitting..." : "Submit assessment"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push("/onboarding/candidate/step-4")}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white"
                >
                  Continue onboarding
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
