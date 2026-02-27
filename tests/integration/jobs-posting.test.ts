import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSessionMock = vi.fn();
const jobCreateMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
  unauthorizedResponse: () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
  forbiddenResponse: () => new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    jobPosting: {
      create: jobCreateMock,
    },
  },
}));

vi.mock("@/lib/match-service", () => ({
  recalculateCandidateMatches: vi.fn(),
}));

describe("POST /api/jobs", () => {
  beforeEach(() => {
    requireSessionMock.mockReset();
    jobCreateMock.mockReset();
  });

  it("creates posting with all 10 mandatory criteria completed", async () => {
    requireSessionMock.mockResolvedValue({
      user: {
        id: "user_1",
        role: "EMPLOYER",
        employer: {
          id: "employer_1",
        },
      },
    });

    jobCreateMock.mockResolvedValue({
      id: "job_1",
      title: "Senior Sales Agent",
      mandatoryCriteriaCount: 10,
      status: "PENDING_PAYMENT",
    });

    const { POST } = await import("@/app/api/jobs/route");
    const response = await POST(
      new Request("http://localhost/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Senior Sales Agent",
          description: "Role description",
          agentType: "Phone Sales",
          availability: "Immediate",
          leadTypes: "Hot leads",
          baseSalary: 8000,
          totalSalary: 12000,
          region: "Center",
          city: "Tel Aviv",
          positionScope: "Full-time",
          employmentType: "Employee",
          interactionType: "Phone",
          optionalFieldsJson: null,
        }),
      }),
    );

    const payload = (await response.json()) as {
      job?: { mandatoryCriteriaCount?: number; status?: string };
      missingMandatoryCriteria?: string[];
    };

    expect(response.status).toBe(201);
    expect(payload.job?.mandatoryCriteriaCount).toBe(10);
    expect(payload.job?.status).toBe("PENDING_PAYMENT");
    expect(payload.missingMandatoryCriteria).toEqual([]);
    expect(jobCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          employerId: "employer_1",
          mandatoryCriteriaCount: 10,
          status: "PENDING_PAYMENT",
        }),
      }),
    );
  });
});
