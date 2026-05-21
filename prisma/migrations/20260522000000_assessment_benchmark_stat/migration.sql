-- Running aggregate of submitted assessment scores per skill dimension.
-- One row per dimension key (e.g. empathyScore). The candidate-facing
-- "national average" is computed by Bayesian smoothing against a 75%
-- starting prior so a freshly-seeded system shows a sensible benchmark
-- and the displayed value migrates toward the empirical mean as
-- completions accumulate.
CREATE TABLE "AssessmentBenchmarkStat" (
    "dimension" TEXT NOT NULL,
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "responses" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssessmentBenchmarkStat_pkey" PRIMARY KEY ("dimension")
);
