import { NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";

import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";

export const runtime = "nodejs";

const bodySchema = z.object({
  description: z.string().min(1).max(10000),
  locale: z.enum(["he", "en"]).optional(),
});

const formStateSchema = z.object({
  title: z.string(),
  description: z.string(),
  requiredExperience: z.string(),
  adVisibility: z.string(),
  adDuration: z.string(),
  minimumRequirements: z.string(),
  jobRegion: z.string(),
  salesInteractionFormat: z.string(),
  employmentScope: z.string(),
  languagesRequired: z.array(z.string()),
  employmentType: z.string(),
  customerTypes: z.array(z.string()),
  leadOrigin: z.array(z.string()),
  baseSalary: z.string(),
  averageTotalCompensation: z.string(),
  keyResponsibilities: z.string(),
  workLocation: z.string(),
  daysWorkingHoursRange: z.array(z.string()),
  productsServicesSold: z.string(),
  averageTenureSalesReps: z.string(),
  averageDealSize: z.string(),
  maximumTotalCompensation: z.string(),
  trainingProgramAvailable: z.string(),
  trainingProgramDuration: z.string(),
  salesDepartmentTenure: z.string(),
  salesDepartmentSize: z.string(),
  salesManagerTenure: z.string(),
  companyTenure: z.string(),
  salesMethodology: z.string(),
  salesRepBenefitsPerks: z.string(),
  kpisMeasurements: z.array(z.string()),
  coachingRoutineCoachType: z.string(),
});

const VALID_VALUES = `
requiredExperience: one of no_experience, up_to_1_year, up_to_2_years, up_to_3_years, more_than_3_years
adVisibility: one of Public, Anonymous
adDuration: "2" or "4"
jobRegion: one of center, north, south, jerusalem, haifa, tel_aviv, beer_sheva, nationwide, remote
salesInteractionFormat: one of phone, frontline, hybrid, field_sales, retail_floor_sales, sales_manager
employmentScope: one of full_time, part_time, shifts, flexible
employmentType: one of employee, freelancer, flexible
languagesRequired: array of hebrew, english, arabic, spanish, french, russian
customerTypes: array of b2c, b2b, b2e, b2g, b2t, none_unknown
leadOrigin: array of inbound, outreach, prospecting, retention
daysWorkingHoursRange: array of sunday_thursday, sunday_friday, monday_friday, alternating_saturdays, alternating_fridays, 9-18, 9-17, 10-18, 8-17, morning_shift, evening_shift, flexible_hours
salesMethodology: one of empathetic, assertive, flexible
kpisMeasurements: array of conversion_rate, monthly_sales_targets, daily_sales_targets, daily_call_volume, average_call_duration, deal_cancellation_rate, number_of_meetings_scheduled, number_of_meetings_completed, number_of_leads_in_pipeline, number_of_quotes_proposals_sent, customer_satisfaction, other
coachingRoutineCoachType: one of yes, no
trainingProgramAvailable: exactly "Yes" or "No" (use "" if unknown)
`;

export async function POST(request: Request) {
  const auth = await requireSession(["EMPLOYER"]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid body", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI service not configured" },
      { status: 503 }
    );
  }

  const openai = new OpenAI({ apiKey });
  const locale = parsed.data.locale ?? "he";
  const languageName = locale === "he" ? "Hebrew" : "English";
  const systemPrompt = `You are a job-posting assistant. Given a short description of a job or company, you output a single JSON object that fills a sales-job posting form. All field names and value types must match exactly.

Rules:
- Use only the allowed enum values listed below. For numeric fields (baseSalary, averageTotalCompensation, averageDealSize, maximumTotalCompensation) use string numbers without commas (e.g. "80000").
- Prefer realistic, professional text for title, description, minimumRequirements, keyResponsibilities, and other free-text fields.
- Write ALL free-text fields (title, description, minimumRequirements, keyResponsibilities, productsServicesSold, workLocation, salesRepBenefitsPerks, and any other freeform text) in ${languageName}. Enum values, numeric values, and field keys must remain in their canonical form (English snake_case as listed below) — do not translate them.
- Keep arrays non-empty where the form requires at least one (e.g. languagesRequired, customerTypes, leadOrigin).
${VALID_VALUES}

Output only valid JSON with these exact keys: title, description, requiredExperience, adVisibility, adDuration, minimumRequirements, jobRegion, salesInteractionFormat, employmentScope, languagesRequired, employmentType, customerTypes, leadOrigin, baseSalary, averageTotalCompensation, keyResponsibilities, workLocation, daysWorkingHoursRange, productsServicesSold, averageTenureSalesReps, averageDealSize, maximumTotalCompensation, trainingProgramAvailable, trainingProgramDuration, salesDepartmentTenure, salesDepartmentSize, salesManagerTenure, companyTenure, salesMethodology, salesRepBenefitsPerks, kpisMeasurements, coachingRoutineCoachType.`;

  const userPrompt = `Generate the full job posting form JSON from this description:\n\n${parsed.data.description}`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw || typeof raw !== "string") {
      return NextResponse.json(
        { error: "Empty or invalid AI response" },
        { status: 502 }
      );
    }

    const data = JSON.parse(raw) as unknown;
    const validated = formStateSchema.safeParse(data);
    if (!validated.success) {
      return NextResponse.json(
        { error: "AI response shape invalid", issues: validated.error.flatten() },
        { status: 502 }
      );
    }

    return NextResponse.json(validated.data);
  } catch (err) {
    if (err instanceof Error && err.message.includes("rate limit")) {
      return NextResponse.json(
        { error: "AI rate limit exceeded. Try again shortly." },
        { status: 429 }
      );
    }
    return NextResponse.json(
      { error: "AI request failed" },
      { status: 502 }
    );
  }
}
