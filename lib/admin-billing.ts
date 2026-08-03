import { PaymentOrderStatus, PaymentOrderType, Prisma } from "@prisma/client";

/**
 * Billing admin query helpers (PRD §7). Shared by the transactions list
 * and its CSV export so a filtered view and its export cannot disagree.
 */

export const TRANSACTION_SELECT = {
  id: true,
  orderType: true,
  packageCode: true,
  status: true,
  amountAgorot: true,
  originalAmountAgorot: true,
  discountPercent: true,
  couponCode: true,
  currency: true,
  provider: true,
  providerIndex: true,
  createdAt: true,
  completedAt: true,
  employer: { select: { companyName: true, userId: true } },
  invoice: { select: { number: true, downloadUrl: true } },
  customDeal: { select: { id: true, type: true } },
} satisfies Prisma.PaymentOrderSelect;

export type TransactionRow = Prisma.PaymentOrderGetPayload<{
  select: typeof TRANSACTION_SELECT;
}>;

export function buildTransactionWhere(
  searchParams: URLSearchParams,
): Prisma.PaymentOrderWhereInput {
  const and: Prisma.PaymentOrderWhereInput[] = [];

  const status = searchParams.get("status")?.trim();
  if (status && status in PaymentOrderStatus) {
    and.push({ status: status as PaymentOrderStatus });
  }

  const orderType = searchParams.get("orderType")?.trim();
  if (orderType && orderType in PaymentOrderType) {
    and.push({ orderType: orderType as PaymentOrderType });
  }

  // §7.1 offers a "subscription / one-time" split as well as the finer
  // product-type filter, because that is the split finance cares about.
  const billing = searchParams.get("billing")?.trim();
  if (billing === "SUBSCRIPTION") {
    and.push({
      orderType: { in: [PaymentOrderType.SUBSCRIPTION, PaymentOrderType.AD_SUBSCRIPTION] },
    });
  } else if (billing === "ONE_TIME") {
    and.push({ orderType: PaymentOrderType.CREDITS });
  }

  const coupon = searchParams.get("coupon")?.trim();
  if (coupon === "WITH") and.push({ couponCode: { not: null } });
  else if (coupon === "WITHOUT") and.push({ couponCode: null });

  const employerUserId = searchParams.get("employerUserId")?.trim();
  if (employerUserId) and.push({ employer: { userId: employerUserId } });

  const q = searchParams.get("q")?.trim();
  if (q) {
    and.push({
      OR: [
        { employer: { companyName: { contains: q, mode: "insensitive" } } },
        { packageCode: { contains: q, mode: "insensitive" } },
        { couponCode: { contains: q, mode: "insensitive" } },
        { providerIndex: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"));
  if (from || to) and.push({ createdAt: { gte: from, lte: to } });

  return and.length > 0 ? { AND: and } : {};
}

function parseDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/**
 * Payment status vocabulary for the UI. PaymentOrderStatus.COMPLETED is
 * surfaced as "Paid" because that is what §7.1 calls it and what an admin
 * reconciling against Stripe expects to read.
 */
export function paymentStatusLabel(status: PaymentOrderStatus): string {
  switch (status) {
    case PaymentOrderStatus.COMPLETED:
      return "Paid";
    case PaymentOrderStatus.PENDING:
      return "Pending";
    case PaymentOrderStatus.FAILED:
      return "Failed";
    case PaymentOrderStatus.CANCELLED:
      return "Cancelled";
    default:
      return status;
  }
}
