export type AssessmentAnswerInput = { questionId: number; optionId: number };

export const STATIC_PROFESSIONAL_SALES_QUESTION_COUNT = 15;

export const PROFESSIONAL_SALES_MODEL_KEYS = [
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
  [K in (typeof PROFESSIONAL_SALES_MODEL_KEYS)[number]]: number;
};

export const PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT = 65;

export function averageProfessionalSalesModelScores(
  modelScores: ProfessionalSalesModelScores,
): number {
  const values = Object.values(modelScores);
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

type Weights = Partial<Record<(typeof PROFESSIONAL_SALES_MODEL_KEYS)[number], number>>;

type StaticOption = { optionId: number; text: string; w: Weights };

type StaticQuestion = { questionId: number; text: string; options: StaticOption[] };

function opt(id: number, text: string, w: Weights): StaticOption {
  return { optionId: id, text, w };
}

export const STATIC_PROFESSIONAL_SALES_QUESTIONS: StaticQuestion[] = [
  {
    questionId: 1,
    text: "After a strong product demonstration, a qualified prospect stops replying to email and does not take your calls. You still believe the opportunity is real. What is the most constructive first step within a professional sales process?",
    options: [
      opt(
        1,
        "Wait at least two weeks before following up, then send a generic brochure—protecting your image but letting momentum fade without a clear next step.",
        {
          proactivityScore: 2,
          processDisciplineScore: 2,
          communicationScore: 2,
        },
      ),
      opt(
        2,
        "Send a concise note that references their stated priorities, proposes one concrete next step, and makes responding easy—professional tone without premature escalation.",
        {
          objectionHandlingScore: 4,
          proactivityScore: 4,
          communicationScore: 4,
          empathyScore: 4,
          processDisciplineScore: 3,
          resilienceScore: 3,
          confidenceScore: 3,
          learningAgilityScore: 3,
          assertivenessScore: 3,
        },
      ),
      opt(
        3,
        "Have your director contact their executive sponsor to pressure the deal, before you confirm that move fits the buyer’s culture and decision process.",
        {
          assertivenessScore: 2,
          processDisciplineScore: 2,
          empathyScore: 2,
        },
      ),
      opt(
        4,
        "Mark the deal lost in the CRM, assume they chose another vendor, and move all effort to net-new leads while skipping a structured stall diagnosis.",
        {
          resilienceScore: 2,
          learningAgilityScore: 2,
          objectionHandlingScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 2,
    text: "In a live negotiation the economic buyer says your total cost is meaningfully higher than a competitor they are seriously considering. You want to protect margin while staying credible. How do you respond in the moment?",
    options: [
      opt(
        1,
        "Match the competitor’s headline price on the spot to stay in the running, then sort out margin and approvals only after you have a verbal commitment.",
        {
          assertivenessScore: 2,
          processDisciplineScore: 2,
          objectionHandlingScore: 2,
        },
      ),
      opt(
        2,
        "Deliver a long monologue that lists every product feature so they see why your solution costs more than the alternative they named.",
        {
          confidenceScore: 3,
          communicationScore: 2,
          empathyScore: 2,
        },
      ),
      opt(
        3,
        "Acknowledge the gap, ask what outcomes and risks drive their choice, tie your price to that value, and align scope so the comparison is apples-to-apples.",
        {
          objectionHandlingScore: 4,
          empathyScore: 4,
          communicationScore: 4,
          confidenceScore: 3,
          processDisciplineScore: 3,
          learningAgilityScore: 3,
          proactivityScore: 3,
          resilienceScore: 3,
          assertivenessScore: 3,
        },
      ),
      opt(
        4,
        "Signal that price should not matter for serious buyers, without unpacking how they define quality or compare vendors on a level field.",
        {
          empathyScore: 1,
          assertivenessScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 3,
    text: "You finished last quarter below quota through a mix of slipped deals and thin pipeline. You are expected to recover this quarter. What is the most balanced way to reset your plan while staying accountable?",
    options: [
      opt(
        1,
        "Re-segment pipeline into real versus hopeful deals, tighten CRM stages and next steps, block calendar for outbound and follow-up, and reset weekly priorities from coverage and velocity—not hours alone.",
        {
          processDisciplineScore: 4,
          proactivityScore: 4,
          resilienceScore: 4,
          learningAgilityScore: 4,
          confidenceScore: 3,
          communicationScore: 3,
          objectionHandlingScore: 3,
          empathyScore: 3,
          assertivenessScore: 3,
        },
      ),
      opt(
        2,
        "Increase email volume and work later each night while keeping the same qualification rules and messaging, hoping activity alone fixes pipeline quality.",
        {
          proactivityScore: 3,
          processDisciplineScore: 2,
          learningAgilityScore: 2,
        },
      ),
      opt(
        3,
        "Stress external market weakness in internal reviews to explain the miss, without a measurable plan or accountability for the quarter ahead.",
        {
          confidenceScore: 2,
          resilienceScore: 2,
        },
      ),
      opt(
        4,
        "Bet the quarter on one oversized opportunity and deprioritize smaller qualified wins that could compound into reliable coverage.",
        {
          assertivenessScore: 2,
          processDisciplineScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 4,
    text: "During an early discovery call with a new account, you need to earn trust and clarity before any formal proposal. How do you structure the conversation so it feels consultative rather than like a one-way pitch?",
    options: [
      opt(
        1,
        "Open with your full corporate deck so they see the narrative before you ask structured discovery questions or test fit.",
        {
          confidenceScore: 3,
          empathyScore: 2,
          communicationScore: 2,
        },
      ),
      opt(
        2,
        "Start with open questions on situation and success criteria, listen closely, reflect what you heard, then map capabilities only to those stated priorities.",
        {
          empathyScore: 4,
          communicationScore: 4,
          processDisciplineScore: 4,
          objectionHandlingScore: 3,
          learningAgilityScore: 3,
          confidenceScore: 3,
          proactivityScore: 3,
          resilienceScore: 3,
          assertivenessScore: 2,
        },
      ),
      opt(
        3,
        "Let the buyer steer without a clear agenda while you improvise, so the conversation feels unstructured and opportunistic.",
        {
          communicationScore: 2,
          learningAgilityScore: 2,
          processDisciplineScore: 2,
        },
      ),
      opt(
        4,
        "Keep replies minimal and steer every topic back to your product, even when they raise goals or concerns outside your pitch.",
        {
          assertivenessScore: 3,
          empathyScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 5,
    text: "The champion tells you they are formally evaluating your solution alongside one other vendor. You want to differentiate without damaging trust. What is the most professional approach?",
    options: [
      opt(
        1,
        "Share negative stories about the other vendor so your solution looks like the safer default in a head-to-head comparison.",
        {
          assertivenessScore: 2,
          empathyScore: 1,
        },
      ),
      opt(
        2,
        "Continue your standard pitch and avoid the parallel evaluation, as if no serious alternative were on the table.",
        {
          confidenceScore: 2,
          learningAgilityScore: 2,
          communicationScore: 2,
        },
      ),
      opt(
        3,
        "Ask how they will decide, what twelve-month success looks like, who influences the outcome, and align proof and follow-up to those criteria with transparent relevance.",
        {
          objectionHandlingScore: 4,
          empathyScore: 4,
          processDisciplineScore: 4,
          communicationScore: 4,
          learningAgilityScore: 3,
          confidenceScore: 3,
          proactivityScore: 3,
          resilienceScore: 3,
          assertivenessScore: 3,
        },
      ),
      opt(
        4,
        "Send a dense feature matrix without first asking which dimensions, trade-offs, or scorecard items actually matter to them.",
        {
          processDisciplineScore: 2,
          communicationScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 6,
    text: "A mid-stage opportunity has gone quiet: meetings are postponed, emails get short replies, and you are unsure whether the problem is timing, internal politics, or loss of interest. What do you do next?",
    options: [
      opt(
        1,
        "Schedule a candid, agenda-based talk on timeline, obstacles, and decision process; invite your champion to co-own whether the initiative still ranks as a priority.",
        {
          communicationScore: 4,
          objectionHandlingScore: 4,
          empathyScore: 4,
          processDisciplineScore: 4,
          assertivenessScore: 3,
          resilienceScore: 3,
          confidenceScore: 3,
          proactivityScore: 3,
          learningAgilityScore: 3,
        },
      ),
      opt(
        2,
        "Send repeated friendly check-ins with no agenda or explicit ask, staying visible without forcing clarity on the stall.",
        {
          resilienceScore: 2,
          processDisciplineScore: 2,
          proactivityScore: 2,
        },
      ),
      opt(
        3,
        "Loop in legal or procurement before your champion agrees that step matches where the deal truly sits in their buying path.",
        {
          assertivenessScore: 2,
          empathyScore: 2,
          processDisciplineScore: 2,
        },
      ),
      opt(
        4,
        "Offer a steep unplanned discount to create urgency while skipping diagnosis of why momentum slowed or who blocked progress.",
        {
          objectionHandlingScore: 2,
          processDisciplineScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 7,
    text: "Your sales leader challenges your forecast in a pipeline review. The pressure is visible to the room. How do you respond in a way that builds credibility?",
    options: [
      opt(
        1,
        "Present evidence per deal: stage discipline, stakeholder coverage, milestones, and risks—without overstating confidence where the facts are still thin.",
        {
          confidenceScore: 4,
          processDisciplineScore: 4,
          communicationScore: 4,
          resilienceScore: 4,
          learningAgilityScore: 3,
          objectionHandlingScore: 3,
          proactivityScore: 3,
          empathyScore: 3,
          assertivenessScore: 3,
        },
      ),
      opt(
        2,
        "Defend your forecast emotionally because you need the commission and cannot afford looking uncertain when leadership challenges you in the room.",
        {
          assertivenessScore: 2,
          resilienceScore: 2,
          confidenceScore: 2,
        },
      ),
      opt(
        3,
        "Silently downstage or remove opportunities after the meeting without discussing assumptions, alignment, or forecast logic with your manager.",
        {
          learningAgilityScore: 1,
          confidenceScore: 2,
          communicationScore: 2,
        },
      ),
      opt(
        4,
        "Agree with every comment to end the review quickly, even when your pipeline notes and data support a materially different forecast story.",
        {
          assertivenessScore: 1,
          confidenceScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 8,
    text: "You lose a significant deal you worked for months. The buyer chose another path. What is a mature, professional response that supports long-term performance?",
    options: [
      opt(
        1,
        "Seek feedback where it helps, capture lessons, thank stakeholders, and refocus on qualified pipeline with a concise review of what to repeat or change.",
        {
          resilienceScore: 4,
          learningAgilityScore: 4,
          empathyScore: 4,
          communicationScore: 3,
          confidenceScore: 3,
          processDisciplineScore: 3,
          objectionHandlingScore: 3,
          proactivityScore: 3,
          assertivenessScore: 2,
        },
      ),
      opt(
        2,
        "Vent only to peers and skip a structured post-mortem on what drove the loss and what you would do differently next cycle.",
        {
          resilienceScore: 2,
          learningAgilityScore: 2,
        },
      ),
      opt(
        3,
        "Decide the buyer was wrong, disengage from follow-up learning, and treat the outcome as irrelevant to your future approach.",
        {
          confidenceScore: 2,
          empathyScore: 2,
        },
      ),
      opt(
        4,
        "Immediately chase every dormant lead at high volume to offset the miss, without re-ranking fit, timing, or qualification.",
        {
          proactivityScore: 3,
          processDisciplineScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 9,
    text: "You are not yet certain who has final budget authority or formal sign-off on a complex B2B purchase. How do you proceed without embarrassing your contact or skipping steps?",
    options: [
      opt(
        1,
        "Build a stakeholder map with your champion: roles, influence, approval order, and who can say yes—then align touches to real decision makers and coaches.",
        {
          processDisciplineScore: 4,
          communicationScore: 4,
          empathyScore: 4,
          learningAgilityScore: 3,
          objectionHandlingScore: 3,
          confidenceScore: 3,
          proactivityScore: 3,
          resilienceScore: 3,
          assertivenessScore: 2,
        },
      ),
      opt(
        2,
        "Keep all communication with your first contact only, avoiding the internal mapping work that complex deals usually require.",
        {
          empathyScore: 2,
          assertivenessScore: 2,
          processDisciplineScore: 2,
        },
      ),
      opt(
        3,
        "Email the CEO cold to force urgency, accepting relationship and political risk you have not qualified inside the account.",
        {
          assertivenessScore: 3,
          processDisciplineScore: 2,
          empathyScore: 1,
        },
      ),
      opt(
        4,
        "Guess who signs, route the contract there, and skip validation of the approval path or executive alignment on the deal.",
        {
          confidenceScore: 2,
          processDisciplineScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 10,
    text: "Near the end of a discovery or solution call, pricing and commercial terms still feel unresolved, but you sense genuine interest. What is a sound way to move forward?",
    options: [
      opt(
        1,
        "Confirm scope, budget guardrails, and timing; explore what must be true for the investment to feel justified—without forcing an on-the-spot discount.",
        {
          objectionHandlingScore: 4,
          empathyScore: 4,
          communicationScore: 4,
          processDisciplineScore: 4,
          confidenceScore: 3,
          learningAgilityScore: 3,
          proactivityScore: 3,
          resilienceScore: 3,
          assertivenessScore: 2,
        },
      ),
      opt(
        2,
        "Cut price on the spot to win a verbal today, before you understand procurement steps, concessions, or trade-offs they require.",
        {
          assertivenessScore: 2,
          processDisciplineScore: 2,
        },
      ),
      opt(
        3,
        "Defer all commercial topics and book another vague meeting, leaving pricing and terms unclear while momentum may fade.",
        {
          communicationScore: 2,
          confidenceScore: 2,
        },
      ),
      opt(
        4,
        "Send a large pricing file with no narrative and no connection to the outcomes, constraints, or success criteria they stated.",
        {
          communicationScore: 2,
          empathyScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 11,
    text: "Your organization launches an expanded offer that changes how you position value to certain segments. You want to represent it competently in front of clients. What do you do first?",
    options: [
      opt(
        1,
        "Memorize the internal announcement and pitch the new offer to every prospect immediately, regardless of segment fit or readiness.",
        {
          proactivityScore: 3,
          empathyScore: 2,
          learningAgilityScore: 2,
        },
      ),
      opt(
        2,
        "Review use cases and talk tracks, rehearse with a peer or manager, then pilot a few suitable accounts before you scale outreach broadly.",
        {
          learningAgilityScore: 4,
          processDisciplineScore: 4,
          communicationScore: 4,
          confidenceScore: 3,
          proactivityScore: 3,
          objectionHandlingScore: 3,
          empathyScore: 3,
          resilienceScore: 3,
          assertivenessScore: 2,
        },
      ),
      opt(
        3,
        "Delay any client mention until a formal training lands months away, even when opportunities clearly match the new offer.",
        {
          resilienceScore: 2,
          proactivityScore: 2,
        },
      ),
      opt(
        4,
        "Sell only legacy products you already know and postpone learning the new package until leadership forces the switch.",
        {
          confidenceScore: 2,
          learningAgilityScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 12,
    text: "A senior buyer is direct, time-pressed, and often interrupts. You still need to qualify and add value. How do you adapt your style in a professional sales conversation?",
    options: [
      opt(
        1,
        "Insist on delivering your full script in order so nothing from the playbook is skipped, even when the buyer resists that pacing.",
        {
          assertivenessScore: 3,
          empathyScore: 1,
          communicationScore: 2,
        },
      ),
      opt(
        2,
        "Match their pace, confirm priorities in their words, use crisp summaries, and cover what you both need despite limited time on the call.",
        {
          communicationScore: 4,
          empathyScore: 4,
          assertivenessScore: 3,
          confidenceScore: 3,
          resilienceScore: 3,
          processDisciplineScore: 3,
          objectionHandlingScore: 3,
          learningAgilityScore: 3,
          proactivityScore: 2,
        },
      ),
      opt(
        3,
        "Withdraw and speak minimally, hoping the buyer becomes easier to read without you changing technique or tempo.",
        {
          resilienceScore: 2,
          assertivenessScore: 2,
        },
      ),
      opt(
        4,
        "Respond with sharp pushback to assert authority in the room, even when it increases tension and slows alignment.",
        {
          assertivenessScore: 3,
          empathyScore: 1,
        },
      ),
    ],
  },
  {
    questionId: 13,
    text: "You are responsible for keeping your pipeline healthy and predictable. Which ongoing habits best reflect disciplined professional sales execution?",
    options: [
      opt(
        1,
        "Work only accounts that replied in the last forty-eight hours and ignore longer-cycle nurture that could convert with patience.",
        {
          proactivityScore: 2,
          processDisciplineScore: 2,
        },
      ),
      opt(
        2,
        "Keep weak opportunities open indefinitely so funnel volume looks healthy, even when close dates and stages are largely fictional.",
        {
          confidenceScore: 1,
          processDisciplineScore: 1,
        },
      ),
      opt(
        3,
        "Depend entirely on inbound leads and avoid proactive outbound sourcing that would diversify your pipeline mix.",
        {
          learningAgilityScore: 2,
          proactivityScore: 2,
        },
      ),
      opt(
        4,
        "Block calendar for prospecting and follow-up, keep CRM stages honest, review pipeline weekly, and refresh sourcing so coverage matches quota.",
        {
          processDisciplineScore: 4,
          proactivityScore: 4,
          resilienceScore: 3,
          learningAgilityScore: 3,
          confidenceScore: 3,
          communicationScore: 3,
          objectionHandlingScore: 3,
          empathyScore: 2,
          assertivenessScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 14,
    text: "Customer success and implementation disagree on how to support a strategic account, and the customer is beginning to notice mixed messages. What is your role as the sales owner of the relationship?",
    options: [
      opt(
        1,
        "Align teams on the customer outcome first, run a joint session if needed, and document roles so the client hears one coherent story.",
        {
          communicationScore: 4,
          processDisciplineScore: 4,
          empathyScore: 4,
          learningAgilityScore: 3,
          objectionHandlingScore: 3,
          confidenceScore: 3,
          proactivityScore: 3,
          resilienceScore: 3,
          assertivenessScore: 2,
        },
      ),
      opt(
        2,
        "Side with whichever internal team you favor, even when that deepens misalignment the customer can already sense.",
        {
          assertivenessScore: 2,
          empathyScore: 2,
        },
      ),
      opt(
        3,
        "Stay out of the dispute and wait for executives to fix it while mixed messages continue to reach the customer.",
        {
          resilienceScore: 2,
          assertivenessScore: 2,
        },
      ),
      opt(
        4,
        "Tell the customer slightly different stories from each function to reduce tension, masking the real disagreement behind the scenes.",
        {
          communicationScore: 1,
          confidenceScore: 1,
        },
      ),
    ],
  },
  {
    questionId: 15,
    text: "Professional selling evolves with markets, buyers, and tools. Which mindset best describes how you approach continuous improvement as a consultative seller?",
    options: [
      opt(
        1,
        "Rely on instinct and tenure from earlier in your career, and treat structured practice as unnecessary overhead.",
        {
          confidenceScore: 2,
          learningAgilityScore: 2,
        },
      ),
      opt(
        2,
        "Copy another rep’s exact phrases without adapting wording, pacing, or proof to your accounts and industries.",
        {
          learningAgilityScore: 2,
          processDisciplineScore: 2,
        },
      ),
      opt(
        3,
        "Pause all coaching and skill work until after this quarter’s number is locked, even when gaps are hurting conversion.",
        {
          proactivityScore: 2,
          resilienceScore: 2,
        },
      ),
      opt(
        4,
        "Seek feedback, review calls, set one improvement theme at a time, and measure impact on discovery, qualification, and forecast accuracy.",
        {
          learningAgilityScore: 4,
          resilienceScore: 4,
          processDisciplineScore: 4,
          communicationScore: 3,
          confidenceScore: 3,
          empathyScore: 3,
          proactivityScore: 3,
          objectionHandlingScore: 3,
          assertivenessScore: 2,
        },
      ),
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
    for (const key of PROFESSIONAL_SALES_MODEL_KEYS) {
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
    for (const key of PROFESSIONAL_SALES_MODEL_KEYS) {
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
