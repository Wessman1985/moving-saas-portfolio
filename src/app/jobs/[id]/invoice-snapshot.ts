import { Prisma } from "../../../generated/prisma/client";
import { roundUpToHalfHour } from "../../../lib/duration";
import { calculatePriceLine, sumPriceLines } from "../price-calculation";

type InvoiceSource = Prisma.JobGetPayload<{
  include: { customer: true; items: true };
}>;

function invoiceLine(
  description: string,
  quantity: Prisma.Decimal,
  unit: string,
  unitPrice: Prisma.Decimal,
  vatPercent: Prisma.Decimal,
  quantityDivisor = 1,
) {
  return {
    description, unit, unitPrice, vatPercent, ...calculatePriceLine(quantity, unitPrice, vatPercent, quantityDivisor),
  };
}

export function buildInvoiceSnapshot(job: InvoiceSource, preparedAt: Date) {
  if (!job.approvedAt || !job.approvedByName) {
    throw new Error("Job approval is missing");
  }

  const hourly = job.pricingType === "HOURLY";
  const unitPrice = hourly ? job.hourlyRate : job.fixedPrice;
  const billedMinutes = hourly && job.billByStartedHalfHour && job.actualMinutes !== null
    ? roundUpToHalfHour(job.actualMinutes) : null;
  const laborQuantity = hourly ? billedMinutes ?? job.actualMinutes : 1;
  if (unitPrice === null || laborQuantity === null) {
    throw new Error("Job price or actual minutes are missing");
  }

  const lines = [
    invoiceLine(hourly ? "Flyttarbete" : "Flyttarbete (fastpris)", new Prisma.Decimal(laborQuantity),
      hourly ? "tim" : "st", unitPrice, job.laborVatPercent, hourly ? 60 : 1),
    ...job.items.map((item) => invoiceLine(
      item.description, item.quantity, "", item.unitPrice, item.vatPercent,
    )),
  ];

  return {
    version: 1,
    currency: "SEK",
    jobId: job.id,
    title: job.title,
    fromAddress: job.fromAddress,
    toAddress: job.toAddress,
    customerReference: job.customerReference,
    customer: {
      name: job.customer.name,
      phone: job.customer.phone,
      organizationNumber: job.customer.organizationNumber,
      email: job.customer.email,
      billingAddress: job.customer.billingAddress,
      billingPostalCode: job.customer.billingPostalCode,
      billingCity: job.customer.billingCity,
    },
    pricingType: job.pricingType,
    paymentMethod: job.paymentMethod,
    actualMinutes: job.actualMinutes,
    billedMinutes,
    approval: { name: job.approvedByName, at: job.approvedAt.toISOString() },
    preparedAt: preparedAt.toISOString(),
    lines: lines.map((line) => ({
      description: line.description,
      quantity: line.quantity.toDecimalPlaces(6).toString(),
      unit: line.unit,
      unitPrice: line.unitPrice.toFixed(2),
      vatPercent: line.vatPercent.toString(),
      net: line.net.toFixed(2),
      vat: line.vat.toFixed(2),
      gross: line.gross.toFixed(2),
    })),
    totals: sumPriceLines(lines),
  };
}

export function readInvoiceSnapshot(value: Prisma.JsonValue, id: string) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      value.version !== 1 || value.currency !== "SEK" || value.jobId !== id) return null;
  return value as ReturnType<typeof buildInvoiceSnapshot>;
}
