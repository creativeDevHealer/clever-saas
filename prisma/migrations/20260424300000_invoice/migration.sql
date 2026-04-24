-- Tax-invoice records issued by an external Israeli invoicing provider
-- (Green Invoice / iCount). We don't generate PDFs — just store pointers.

CREATE TABLE "Invoice" (
  "id"                TEXT NOT NULL,
  "paymentOrderId"    TEXT NOT NULL,
  "provider"          TEXT NOT NULL DEFAULT 'GREEN_INVOICE',
  "providerInvoiceId" TEXT NOT NULL,
  "number"            TEXT,
  "downloadUrl"       TEXT,
  "issuedAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Invoice_paymentOrderId_key" ON "Invoice"("paymentOrderId");
CREATE INDEX "Invoice_paymentOrderId_idx" ON "Invoice"("paymentOrderId");

ALTER TABLE "Invoice"
  ADD CONSTRAINT "Invoice_paymentOrderId_fkey"
  FOREIGN KEY ("paymentOrderId") REFERENCES "PaymentOrder"("id") ON DELETE CASCADE;
