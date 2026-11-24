import { Prisma } from "../../../generated/prisma/client";
import { roundUpToHalfHour } from "../../../lib/duration";

type InvoiceSource = Prisma.JobGetPayload<{
  include: { customer: true; items: true };
}>;

const InvoiceDecimal = Prisma.Decimal.clone({ precision: 40 });

function invoiceLine(
  description: string,
  quantity: Prisma.Decimal,
  unit: string,
  unitPrice: Prisma.Decimal,
  vatPercent: Prisma.Decimal,
  quantityDivisor = 1,
) {
  const net = new InvoiceDecimal(quantity).times(unitPrice).div(quantityDivisor).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const vat = net.times(vatPercent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  return {
    description, quantity: new InvoiceDecimal(quantity).div(quantityDivisor), unit, unitPrice, vatPercent,
    net, vat, gross: net.plus(vat),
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

  const total = (field: "net" | "vat" | "gross") =>
    lines.reduce((sum, line) => sum.plus(line[field]), new InvoiceDecimal(0)).toFixed(2);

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
    totals: { net: total("net"), vat: total("vat"), gross: total("gross") },
  };
}

export function readInvoiceSnapshot(value: Prisma.JsonValue, id: string) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      value.version !== 1 || value.currency !== "SEK" || value.jobId !== id) return null;
  return value as ReturnType<typeof buildInvoiceSnapshot>;
}
