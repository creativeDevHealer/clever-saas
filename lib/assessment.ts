import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

type ParsedRow = string[];
type RawDimensionScore = Record<string, number>;

export type AssessmentOption = {
  optionId: number;
  text: string;
  scores: RawDimensionScore;
};

export type AssessmentQuestion = {
  questionId: number;
  text: string;
  options: AssessmentOption[];
};

export type AssessmentDefinition = {
  questions: AssessmentQuestion[];
  dimensions: string[];
  minByDimension: Record<string, number>;
  maxByDimension: Record<string, number>;
};

export type AssessmentAnswerInput = {
  questionId: number;
  optionId: number;
};

type AnswerWithOption = {
  questionId: number;
  option: AssessmentOption;
};

const MATRIX_FILE_SUFFIX = "Scoring Matrix.csv";

const normalizeDimensionName = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

const isNonEmpty = (value: string | null | undefined) =>
  typeof value === "string" && value.trim().length > 0;

function parseCsvRows(content: string): ParsedRow[] {
  const rows: ParsedRow[] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < content.length; i += 1) {
    const char = content[i];
    const next = content[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }

    if (!inQuotes && (char === "\n" || char === "\r")) {
      if (char === "\r" && next === "\n") {
        i += 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }

    cell += char;
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((currentRow) => currentRow.some((entry) => isNonEmpty(entry)));
}

let cachedDefinition: AssessmentDefinition | null = null;

async function resolveMatrixFilePath() {
  const documentsDir = path.join(process.cwd(), "Documents");
  const entries = await readdir(documentsDir);
  const matrixFile = entries.find((entry) =>
    entry.toLowerCase().endsWith(MATRIX_FILE_SUFFIX.toLowerCase()),
  );

  if (!matrixFile) {
    throw new Error(`Unable to locate assessment matrix file: ${MATRIX_FILE_SUFFIX}`);
  }

  return path.join(documentsDir, matrixFile);
}

async function loadRawRows() {
  const absolutePath = await resolveMatrixFilePath();
  const fileBuffer = await readFile(absolutePath);
  const content = fileBuffer.toString("utf-8");
  return parseCsvRows(content);
}

function toNumber(value: string) {
  const parsed = Number(value.trim());
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return parsed;
}

function buildDefinition(rows: ParsedRow[]): AssessmentDefinition {
  if (rows.length < 2) {
    throw new Error("Assessment scoring matrix is empty.");
  }

  const headerRow = rows[0];
  const questionColumnIndex = 1;
  const answerColumnIndex = 2;
  const dimensionStartIndex = 3;
  const dimensions = headerRow
    .slice(dimensionStartIndex)
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

  if (dimensions.length === 0) {
    throw new Error("Assessment scoring matrix has no dimensions.");
  }

  const questions: AssessmentQuestion[] = [];
  let currentQuestion: AssessmentQuestion | null = null;
  let optionCounter = 0;

  for (const row of rows.slice(1)) {
    const rawQuestionId = row[0]?.trim();
    const rawQuestionText = row[questionColumnIndex]?.trim() ?? "";
    const rawAnswerText = row[answerColumnIndex]?.trim() ?? "";

    if (!isNonEmpty(rawAnswerText)) {
      continue;
    }

    if (isNonEmpty(rawQuestionId)) {
      const parsedQuestionId = Number(rawQuestionId);
      if (!Number.isInteger(parsedQuestionId)) {
        throw new Error(`Invalid question id in scoring matrix: ${rawQuestionId}`);
      }

      currentQuestion = {
        questionId: parsedQuestionId,
        text: rawQuestionText,
        options: [],
      };
      questions.push(currentQuestion);
      optionCounter = 0;
    }

    if (!currentQuestion) {
      throw new Error("Scoring matrix contains an answer row before a question row.");
    }

    optionCounter += 1;
    const scores: RawDimensionScore = {};
    dimensions.forEach((dimension, index) => {
      const cell = row[dimensionStartIndex + index] ?? "";
      if (!isNonEmpty(cell)) {
        return;
      }
      const parsed = toNumber(cell);
      if (parsed == null) {
        return;
      }
      scores[dimension] = parsed;
    });

    currentQuestion.options.push({
      optionId: optionCounter,
      text: rawAnswerText,
      scores,
    });
  }

  if (questions.length === 0) {
    throw new Error("Scoring matrix does not contain questions.");
  }

  const minByDimension: Record<string, number> = {};
  const maxByDimension: Record<string, number> = {};

  for (const dimension of dimensions) {
    minByDimension[dimension] = 0;
    maxByDimension[dimension] = 0;
  }

  for (const question of questions) {
    for (const dimension of dimensions) {
      const values = question.options
        .map((option) => option.scores[dimension])
        .filter((value): value is number => typeof value === "number");

      if (values.length === 0) {
        continue;
      }

      minByDimension[dimension] += Math.min(...values);
      maxByDimension[dimension] += Math.max(...values);
    }
  }

  return {
    questions,
    dimensions,
    minByDimension,
    maxByDimension,
  };
}

export async function getAssessmentDefinition() {
  if (cachedDefinition) {
    return cachedDefinition;
  }

  const rows = await loadRawRows();
  cachedDefinition = buildDefinition(rows);
  return cachedDefinition;
}

function resolveSelectedOptions(
  definition: AssessmentDefinition,
  answers: AssessmentAnswerInput[],
) {
  const answerMap = new Map<number, AssessmentAnswerInput>();
  for (const answer of answers) {
    answerMap.set(answer.questionId, answer);
  }

  const selected: AnswerWithOption[] = [];
  const missingQuestionIds: number[] = [];

  for (const question of definition.questions) {
    const answer = answerMap.get(question.questionId);
    if (!answer) {
      missingQuestionIds.push(question.questionId);
      continue;
    }

    const option = question.options.find((item) => item.optionId === answer.optionId);
    if (!option) {
      throw new Error(`Invalid optionId ${answer.optionId} for questionId ${answer.questionId}.`);
    }

    selected.push({
      questionId: question.questionId,
      option,
    });
  }

  if (missingQuestionIds.length > 0) {
    throw new Error(`Missing answers for question ids: ${missingQuestionIds.join(", ")}`);
  }

  return selected;
}

type AssessmentDimensionSummary = {
  raw: number;
  percent: number;
};

export type AssessmentScoringResult = {
  dimensionScores: Record<string, AssessmentDimensionSummary>;
  modelScores: {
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
  rawAnswersJson: string;
};

function toPercent(raw: number, min: number, max: number) {
  if (max <= min) {
    return 0;
  }
  const ratio = (raw - min) / (max - min);
  const normalized = Math.min(1, Math.max(0, ratio));
  return Math.round(normalized * 100);
}

function averageRounded(values: number[]) {
  if (values.length === 0) {
    return 0;
  }
  return Math.round(values.reduce((acc, value) => acc + value, 0) / values.length);
}

function pickDimensionPercent(
  scores: Record<string, AssessmentDimensionSummary>,
  normalizedDimension: string,
) {
  const entry = Object.entries(scores).find(
    ([dimension]) => normalizeDimensionName(dimension) === normalizedDimension,
  );
  if (!entry) {
    return 0;
  }
  return entry[1].percent;
}

export async function scoreCandidateAssessment(answers: AssessmentAnswerInput[]) {
  const definition = await getAssessmentDefinition();
  const selected = resolveSelectedOptions(definition, answers);

  const rawByDimension: Record<string, number> = {};
  for (const dimension of definition.dimensions) {
    rawByDimension[dimension] = 0;
  }

  for (const { option } of selected) {
    for (const [dimension, score] of Object.entries(option.scores)) {
      rawByDimension[dimension] = (rawByDimension[dimension] ?? 0) + score;
    }
  }

  const dimensionScores: Record<string, AssessmentDimensionSummary> = {};
  for (const dimension of definition.dimensions) {
    const raw = rawByDimension[dimension] ?? 0;
    const min = definition.minByDimension[dimension] ?? 0;
    const max = definition.maxByDimension[dimension] ?? 0;
    dimensionScores[dimension] = {
      raw,
      percent: toPercent(raw, min, max),
    };
  }

  const empathy = pickDimensionPercent(dimensionScores, "empathy");
  const selfConfidence = pickDimensionPercent(dimensionScores, "selfconfidence");
  const coachability = pickDimensionPercent(
    dimensionScores,
    "coachabilityabilitytoworkwithinstructure",
  );
  const persistence = pickDimensionPercent(dimensionScores, "persistenceandmotivation");
  const objectionHandling = pickDimensionPercent(dimensionScores, "objectionhandling");
  const resilience = pickDimensionPercent(dimensionScores, "mentalresilience");
  const thoroughness = pickDimensionPercent(
    dimensionScores,
    "thoroughnessorganizationandanalyticalskills",
  );
  const responsibility = pickDimensionPercent(dimensionScores, "responsibility");
  const proactivity = pickDimensionPercent(dimensionScores, "proactivityindependence");

  return {
    dimensionScores,
    modelScores: {
      confidenceScore: selfConfidence,
      objectionHandlingScore: objectionHandling,
      proactivityScore: proactivity,
      resilienceScore: resilience,
      communicationScore: averageRounded([empathy, selfConfidence, objectionHandling]),
      processDisciplineScore: averageRounded([thoroughness, responsibility]),
      learningAgilityScore: coachability,
      empathyScore: empathy,
      assertivenessScore: persistence,
    },
    rawAnswersJson: JSON.stringify({
      answers: selected.map(({ questionId, option }) => ({
        questionId,
        optionId: option.optionId,
        answer: option.text,
      })),
      dimensionScores,
    }),
  } satisfies AssessmentScoringResult;
}
