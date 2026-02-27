import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSessionMock = vi.fn();
const upsertCheckoutSessionMock = vi.fn();
const checkoutCreateMock = vi.fn();
const calculateCheckoutAmountMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
  unauthorizedResponse: () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
  forbiddenResponse: () => new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    stripeCheckoutSession: {
      upsert: upsertCheckoutSessionMock,
    },
  },
}));

vi.mock("@/lib/stripe", () => ({
  resolveAppUrl: () => "https://app.example.com",
  getStripe: () => ({
    checkout: {
      sessions: {
        create: checkoutCreateMock,
      },
    },
  }),
}));

vi.mock("@/lib/subscription", () => ({
  calculateCheckoutAmountCents: calculateCheckoutAmountMock,
}));

describe("POST /api/payments/checkout", () => {
  beforeEach(() => {
    requireSessionMock.mockReset();
    upsertCheckoutSessionMock.mockReset();
    checkoutCreateMock.mockReset();
    calculateCheckoutAmountMock.mockReset();
  });

  it("creates Stripe checkout session and persists it", async () => {
    requireSessionMock.mockResolvedValue({
      user: {
        id: "user_1",
        email: "employer@example.com",
        role: "EMPLOYER",
        employer: {
          id: "employer_1",
        },
      },
    });
    calculateCheckoutAmountMock.mockReturnValue(24900);
    checkoutCreateMock.mockResolvedValue({
      id: "cs_test_123",
      url: "https://stripe.example.com/session/cs_test_123",
    });
    upsertCheckoutSessionMock.mockResolvedValue(undefined);

    const { POST } = await import("@/app/api/payments/checkout/route");
    const response = await POST(
      new Request("http://localhost/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planType: "BASIC",
          postingPackageSize: 3,
          durationWeeks: 2,
          context: "dashboard",
        }),
      }),
    );

    const payload = (await response.json()) as {
      sessionId?: string;
      checkoutUrl?: string;
    };

    expect(response.status).toBe(200);
    expect(payload.sessionId).toBe("cs_test_123");
    expect(payload.checkoutUrl).toBe("https://stripe.example.com/session/cs_test_123");
    expect(calculateCheckoutAmountMock).toHaveBeenCalledWith("BASIC", 3, 2);
    expect(upsertCheckoutSessionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { sessionId: "cs_test_123" },
      }),
    );
  });
});
