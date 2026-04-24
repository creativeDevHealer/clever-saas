/**
 * Tax-invoice issuing via Green Invoice (greeninvoice.co.il).
 *
 * The provider has a JWT-based API. We authenticate per-request with an
 * API key + secret, issue a document (type 400 = tax invoice/receipt,
 * Heb. "חשבונית מס קבלה"), store the returned document ID + PDF URL on
 * our `Invoice` row.
 *
 * Env (all optional — the helper soft-fails if unset so the payment
 * flow never breaks on missing invoicing credentials):
 *   GREEN_INVOICE_API_KEY
 *   GREEN_INVOICE_API_SECRET
 *   GREEN_INVOICE_BASE_URL    default "https://api.greeninvoice.co.il/api/v1"
 *   GREEN_INVOICE_SANDBOX_URL override for sandbox testing
 *
 * To switch providers later (e.g. iCount / EasyCount), just swap the
 * `issueInvoice` implementation — PaymentOrder and Invoice models don't
 * care.
 */

export type IssueInvoiceInput = {
  paymentOrderId: string;
  amountIls: number;
  description: string;
  customer: {
    name: string;
    email: string | null;
    taxId?: string | null;
    address?: string | null;
  };
};

export type IssueInvoiceResult = {
  issued: boolean;
  providerInvoiceId?: string;
  number?: string;
  downloadUrl?: string;
  reason?: "no_credentials" | "api_error" | "network_error";
  status?: number;
};

export async function issueInvoice(input: IssueInvoiceInput): Promise<IssueInvoiceResult> {
  const apiKey = process.env.GREEN_INVOICE_API_KEY;
  const apiSecret = process.env.GREEN_INVOICE_API_SECRET;
  const baseUrl =
    process.env.GREEN_INVOICE_BASE_URL?.replace(/\/$/, "") ??
    process.env.GREEN_INVOICE_SANDBOX_URL?.replace(/\/$/, "") ??
    "https://api.greeninvoice.co.il/api/v1";

  if (!apiKey || !apiSecret) {
    console.warn(
      "[invoice] GREEN_INVOICE_API_KEY/SECRET not set — skipping invoice issuance.",
      { orderId: input.paymentOrderId },
    );
    return { issued: false, reason: "no_credentials" };
  }

  try {
    // 1. Exchange key+secret for a short-lived JWT.
    const authRes = await fetch(`${baseUrl}/account/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: apiKey, secret: apiSecret }),
    });
    if (!authRes.ok) {
      const body = await authRes.text().catch(() => "");
      console.error("[invoice] Green Invoice auth error", {
        status: authRes.status,
        body: body.slice(0, 500),
      });
      return { issued: false, reason: "api_error", status: authRes.status };
    }
    const authPayload = (await authRes.json()) as { token?: string };
    if (!authPayload.token) {
      return { issued: false, reason: "api_error" };
    }

    // 2. Create the document. Type 400 = "חשבונית מס קבלה" (tax invoice +
    // receipt combined), which is the right shape for an already-paid
    // online transaction. See Green Invoice docs for other types.
    const docRes = await fetch(`${baseUrl}/documents`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authPayload.token}`,
      },
      body: JSON.stringify({
        type: 400,
        description: input.description,
        lang: "he",
        currency: "ILS",
        vatType: 0, // Standard VAT handling.
        client: {
          name: input.customer.name,
          emails: input.customer.email ? [input.customer.email] : [],
          taxId: input.customer.taxId ?? undefined,
          address: input.customer.address ?? undefined,
        },
        income: [
          {
            description: input.description,
            quantity: 1,
            price: input.amountIls,
            currency: "ILS",
            vatType: 0,
          },
        ],
        payment: [
          {
            type: 3, // Credit card.
            price: input.amountIls,
            currency: "ILS",
            date: new Date().toISOString().slice(0, 10),
          },
        ],
      }),
    });

    if (!docRes.ok) {
      const body = await docRes.text().catch(() => "");
      console.error("[invoice] Green Invoice document error", {
        status: docRes.status,
        body: body.slice(0, 500),
        orderId: input.paymentOrderId,
      });
      return { issued: false, reason: "api_error", status: docRes.status };
    }
    const docPayload = (await docRes.json()) as {
      id?: string;
      number?: number | string;
      url?: { he?: string; en?: string; origin?: string };
    };

    return {
      issued: true,
      providerInvoiceId: docPayload.id ?? "",
      number: docPayload.number ? String(docPayload.number) : undefined,
      downloadUrl: docPayload.url?.origin ?? docPayload.url?.he ?? docPayload.url?.en,
      status: docRes.status,
    };
  } catch (err) {
    console.error("[invoice] Green Invoice network error", err);
    return { issued: false, reason: "network_error" };
  }
}
