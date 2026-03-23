export type AssessmentAnswerInput = { questionId: number; optionId: number };

export const STATIC_PROFESSIONAL_SALES_QUESTION_COUNT = 15;

const MODEL_KEYS = [
  "confidenceScore",
  "objectionHandlingScore",
  "proactivityScore",
  "resilienceScore",
  "communicationScore",
  "processDisciplineScore",
  "learningAgilityScore",
  "empathyScore",
  "assertivenessScore",
] as const;

export type ProfessionalSalesModelScores = {
  [K in (typeof MODEL_KEYS)[number]]: number;
};

type Weights = Partial<Record<(typeof MODEL_KEYS)[number], number>>;

type StaticOption = { optionId: number; text: string; w: Weights };

type StaticQuestion = { questionId: number; text: string; options: StaticOption[] };

function opt(id: number, text: string, w: Weights): StaticOption {
  return { optionId: id, text, w };
}

const STRONG_FIRST_OPTION: Weights = {
  confidenceScore: 4,
  objectionHandlingScore: 4,
  proactivityScore: 4,
  resilienceScore: 4,
  communicationScore: 4,
  processDisciplineScore: 4,
  learningAgilityScore: 4,
  empathyScore: 4,
  assertivenessScore: 4,
};

export const STATIC_PROFESSIONAL_SALES_QUESTIONS: StaticQuestion[] = [
  {
    questionId: 1,
    text: "A promising lead has gone quiet after your demo. What do you do first?",
    options: [
      opt(1, "Send a short check-in and propose one concrete next step.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Wait a few days—they probably need space.", {
        resilienceScore: 2,
        proactivityScore: 1,
      }),
      opt(3, "Ask your manager to call their executive sponsor.", {
        learningAgilityScore: 2,
        assertivenessScore: 2,
      }),
      opt(4, "Assume the deal is dead and move on to new pipeline.", {
        resilienceScore: 3,
        objectionHandlingScore: 1,
      }),
    ],
  },
  {
    questionId: 2,
    text: "The prospect says your price is higher than a competitor. How do you respond?",
    options: [
      opt(1, "Explore what outcomes they need and tie value to those outcomes.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Immediately offer a discount to stay in the race.", {
        assertivenessScore: 2,
        processDisciplineScore: 1,
      }),
      opt(3, "Explain why your product is objectively better, point by point.", {
        confidenceScore: 3,
        assertivenessScore: 3,
        empathyScore: 1,
      }),
      opt(4, "Send a long email with every feature comparison.", {
        communicationScore: 2,
        processDisciplineScore: 2,
      }),
    ],
  },
  {
    questionId: 3,
    text: "You missed last quarter’s target. How do you approach this quarter?",
    options: [
      opt(1, "Review pipeline quality, block time for prospecting, and adjust your plan.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Work longer hours and send more emails without changing strategy.", {
        proactivityScore: 3,
        learningAgilityScore: 1,
      }),
      opt(3, "Blame market conditions when discussing numbers internally.", {
        confidenceScore: 1,
        resilienceScore: 1,
      }),
      opt(4, "Focus only on the largest deals and ignore smaller opportunities.", {
        assertivenessScore: 3,
        processDisciplineScore: 1,
      }),
    ],
  },
  {
    questionId: 4,
    text: "On a discovery call, how do you balance talking and listening?",
    options: [
      opt(1, "Ask open questions first; summarize what you heard before pitching.", {
        empathyScore: 4,
        communicationScore: 4,
        processDisciplineScore: 3,
      }),
      opt(2, "Present the deck early so they see the full story.", {
        confidenceScore: 3,
        empathyScore: 1,
      }),
      opt(3, "Let them talk without a structure and improvise.", {
        communicationScore: 2,
        learningAgilityScore: 2,
      }),
      opt(4, "Keep answers short and redirect every answer to your product.", {
        assertivenessScore: 3,
        empathyScore: 1,
      }),
    ],
  },
  {
    questionId: 5,
    text: "A buyer mentions they are also evaluating another vendor. What’s your move?",
    options: [
      opt(1, "Ask how they’ll decide and what success looks like for them.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Speak negatively about the competitor to create doubt.", {
        assertivenessScore: 3,
        empathyScore: 1,
      }),
      opt(3, "Ignore it and continue your standard pitch.", {
        confidenceScore: 2,
        learningAgilityScore: 1,
      }),
      opt(4, "Send a side-by-side sheet without asking what they care about.", {
        processDisciplineScore: 2,
        communicationScore: 2,
      }),
    ],
  },
  {
    questionId: 6,
    text: "A deal stalls for weeks with no clear reason. What do you do?",
    options: [
      opt(1, "Schedule a frank conversation about timeline, blockers, and decision process.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Keep sending friendly follow-ups with no agenda.", {
        resilienceScore: 2,
        processDisciplineScore: 1,
      }),
      opt(3, "Escalate to legal or finance without aligning with the champion.", {
        assertivenessScore: 3,
        empathyScore: 1,
      }),
      opt(4, "Offer a steep last-minute incentive to unstick it.", {
        objectionHandlingScore: 2,
        processDisciplineScore: 1,
      }),
    ],
  },
  {
    questionId: 7,
    text: "Your manager questions your forecast. How do you handle it?",
    options: [
      opt(1, "Walk through evidence: stage, stakeholder coverage, and risks for each deal.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Defend the number emotionally because you need to hit quota.", {
        assertivenessScore: 3,
        resilienceScore: 1,
      }),
      opt(3, "Lower the forecast quietly without discussion.", {
        learningAgilityScore: 1,
        confidenceScore: 1,
      }),
      opt(4, "Agree with everything they say to end the meeting quickly.", {
        assertivenessScore: 1,
        confidenceScore: 1,
      }),
    ],
  },
  {
    questionId: 8,
    text: "You lose a deal you worked on for months. What’s your reaction?",
    options: [
      opt(1, "Request honest feedback, note lessons, and reallocate time to qualified pipeline.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Vent only to peers and avoid reviewing the loss.", {
        resilienceScore: 2,
        learningAgilityScore: 1,
      }),
      opt(3, "Assume the buyer made a mistake and stop engaging.", {
        confidenceScore: 2,
        empathyScore: 1,
      }),
      opt(4, "Immediately chase every old lead without prioritizing.", {
        proactivityScore: 3,
        processDisciplineScore: 1,
      }),
    ],
  },
  {
    questionId: 9,
    text: "You’re unsure who actually signs off. How do you proceed?",
    options: [
      opt(1, "Map stakeholders: roles, influence, and approval steps with your champion.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Keep talking only to your first contact to avoid confusion.", {
        empathyScore: 2,
        assertivenessScore: 1,
      }),
      opt(3, "Email the CEO directly to speed things up.", {
        assertivenessScore: 4,
        processDisciplineScore: 1,
      }),
      opt(4, "Guess the approver and send the contract there.", {
        confidenceScore: 2,
        processDisciplineScore: 1,
      }),
    ],
  },
  {
    questionId: 10,
    text: "At the end of a call, pricing still feels unresolved. What do you do?",
    options: [
      opt(1, "Confirm budget range, decision timeline, and what would make price acceptable.", {
        objectionHandlingScore: 4,
        empathyScore: 3,
        processDisciplineScore: 3,
      }),
      opt(2, "Drop your price on the spot to close today.", {
        assertivenessScore: 3,
        processDisciplineScore: 1,
      }),
      opt(3, "Avoid price and schedule another generic meeting.", {
        communicationScore: 1,
        confidenceScore: 1,
      }),
      opt(4, "Send a complex pricing spreadsheet without context.", {
        communicationScore: 2,
        empathyScore: 1,
      }),
    ],
  },
  {
    questionId: 11,
    text: "Your company launches a new offer. How do you get productive on it?",
    options: [
      opt(1, "Study use cases, practice talk tracks, and pilot with a few trusted prospects.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Wait until official training before mentioning it to anyone.", {
        resilienceScore: 2,
        proactivityScore: 1,
      }),
      opt(3, "Pitch it to everyone immediately without tailoring.", {
        proactivityScore: 4,
        empathyScore: 1,
      }),
      opt(4, "Focus only on old products you already know well.", {
        confidenceScore: 3,
        learningAgilityScore: 1,
      }),
    ],
  },
  {
    questionId: 12,
    text: "A prospect is blunt and interrupts you often. How do you adapt?",
    options: [
      opt(1, "Match their pace, get to the point, and confirm priorities in their language.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Insist on finishing your script so nothing is skipped.", {
        assertivenessScore: 4,
        empathyScore: 1,
      }),
      opt(3, "Become quieter and hope they soften.", {
        resilienceScore: 2,
        assertivenessScore: 1,
      }),
      opt(4, "Push back sharply so they respect your time.", {
        assertivenessScore: 3,
        empathyScore: 1,
      }),
    ],
  },
  {
    questionId: 13,
    text: "How do you keep your pipeline healthy week to week?",
    options: [
      opt(1, "Block calendar for outbound, hygiene in CRM, and honest stage updates.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Only work opportunities that replied in the last 48 hours.", {
        proactivityScore: 2,
        processDisciplineScore: 1,
      }),
      opt(3, "Keep weak deals open to inflate pipeline volume.", {
        confidenceScore: 1,
        processDisciplineScore: 1,
      }),
      opt(4, "Rely on marketing leads without adding your own sourcing.", {
        learningAgilityScore: 1,
        proactivityScore: 1,
      }),
    ],
  },
  {
    questionId: 14,
    text: "Two internal teams disagree on how to support an account. What’s your role?",
    options: [
      opt(1, "Facilitate alignment on customer outcome and document a clear handoff.", {
        communicationScore: 4,
        processDisciplineScore: 3,
        empathyScore: 3,
      }),
      opt(2, "Side with the team you like best.", {
        assertivenessScore: 2,
        empathyScore: 1,
      }),
      opt(3, "Stay out of it and let leadership fight it out.", {
        resilienceScore: 2,
        assertivenessScore: 1,
      }),
      opt(4, "Tell the customer different stories to keep everyone calm.", {
        communicationScore: 1,
        confidenceScore: 1,
      }),
    ],
  },
  {
    questionId: 15,
    text: "Thinking ahead, what best describes how you grow as a seller?",
    options: [
      opt(1, "Seek feedback, replay calls, and test one new skill at a time.", { ...STRONG_FIRST_OPTION }),
      opt(2, "Rely on natural talent and avoid structured practice.", {
        confidenceScore: 3,
        learningAgilityScore: 1,
      }),
      opt(3, "Copy whatever top rep said last week without context.", {
        learningAgilityScore: 2,
        processDisciplineScore: 1,
      }),
      opt(4, "Focus only on hitting this month; development can wait.", {
        proactivityScore: 2,
        resilienceScore: 1,
      }),
    ],
  },
];

function emptyModelTotals(): ProfessionalSalesModelScores {
  return {
    confidenceScore: 0,
    objectionHandlingScore: 0,
    proactivityScore: 0,
    resilienceScore: 0,
    communicationScore: 0,
    processDisciplineScore: 0,
    learningAgilityScore: 0,
    empathyScore: 0,
    assertivenessScore: 0,
  };
}

const MAX_RAW_BY_MODEL: ProfessionalSalesModelScores = (() => {
  const max = emptyModelTotals();
  for (const q of STATIC_PROFESSIONAL_SALES_QUESTIONS) {
    for (const key of MODEL_KEYS) {
      const best = Math.max(0, ...q.options.map((o) => o.w[key] ?? 0));
      max[key] += best;
    }
  }
  return max;
})();

function toPercent(raw: number, maxRaw: number): number {
  if (maxRaw <= 0) return 0;
  return Math.min(100, Math.round((raw / maxRaw) * 100));
}

const questionById = new Map(
  STATIC_PROFESSIONAL_SALES_QUESTIONS.map((q) => [q.questionId, q]),
);

export function getStaticProfessionalSalesQuestionsPayload() {
  return STATIC_PROFESSIONAL_SALES_QUESTIONS.map((q) => ({
    questionId: q.questionId,
    text: q.text,
    options: q.options.map(({ optionId, text }) => ({ optionId, text })),
  }));
}

export function validateStaticProfessionalSalesAnswers(answers: AssessmentAnswerInput[]): string | null {
  if (answers.length !== STATIC_PROFESSIONAL_SALES_QUESTION_COUNT) {
    return `Expected ${STATIC_PROFESSIONAL_SALES_QUESTION_COUNT} answers.`;
  }
  const seen = new Set<number>();
  for (const a of answers) {
    if (!Number.isInteger(a.questionId) || !Number.isInteger(a.optionId)) {
      return "Invalid answer payload.";
    }
    if (seen.has(a.questionId)) {
      return "Duplicate question in answers.";
    }
    seen.add(a.questionId);
    const q = questionById.get(a.questionId);
    if (!q) {
      return "Unknown question id.";
    }
    if (!q.options.some((o) => o.optionId === a.optionId)) {
      return "Invalid option for question.";
    }
  }
  for (let i = 1; i <= STATIC_PROFESSIONAL_SALES_QUESTION_COUNT; i += 1) {
    if (!seen.has(i)) {
      return "Missing answers for one or more questions.";
    }
  }
  return null;
}

export function scoreStaticProfessionalSalesAssessment(answers: AssessmentAnswerInput[]): {
  modelScores: ProfessionalSalesModelScores;
  rawAnswersJson: string;
} {
  const err = validateStaticProfessionalSalesAnswers(answers);
  if (err) {
    throw new Error(err);
  }
  const raw = emptyModelTotals();
  const resolved: { questionId: number; optionId: number; text: string }[] = [];
  for (const a of answers) {
    const q = questionById.get(a.questionId)!;
    const opt = q.options.find((o) => o.optionId === a.optionId)!;
    for (const key of MODEL_KEYS) {
      raw[key] += opt.w[key] ?? 0;
    }
    resolved.push({ questionId: a.questionId, optionId: a.optionId, text: opt.text });
  }
  const modelScores: ProfessionalSalesModelScores = {
    confidenceScore: toPercent(raw.confidenceScore, MAX_RAW_BY_MODEL.confidenceScore),
    objectionHandlingScore: toPercent(raw.objectionHandlingScore, MAX_RAW_BY_MODEL.objectionHandlingScore),
    proactivityScore: toPercent(raw.proactivityScore, MAX_RAW_BY_MODEL.proactivityScore),
    resilienceScore: toPercent(raw.resilienceScore, MAX_RAW_BY_MODEL.resilienceScore),
    communicationScore: toPercent(raw.communicationScore, MAX_RAW_BY_MODEL.communicationScore),
    processDisciplineScore: toPercent(raw.processDisciplineScore, MAX_RAW_BY_MODEL.processDisciplineScore),
    learningAgilityScore: toPercent(raw.learningAgilityScore, MAX_RAW_BY_MODEL.learningAgilityScore),
    empathyScore: toPercent(raw.empathyScore, MAX_RAW_BY_MODEL.empathyScore),
    assertivenessScore: toPercent(raw.assertivenessScore, MAX_RAW_BY_MODEL.assertivenessScore),
  };
  return {
    modelScores,
    rawAnswersJson: JSON.stringify({
      source: "static_professional_sales_v1",
      answers: resolved,
      rawTotals: raw,
      maxTotals: MAX_RAW_BY_MODEL,
    }),
  };
}
