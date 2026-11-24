import { createHash } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";
import { moveDateKey, parseMoveSchedule } from "../../lib/move-date";
import { roundUpToHalfHour } from "../../lib/duration";
import { calculatePriceLine, sumPriceLines } from "./price-calculation";
import { bookingPlanError, routePlanningFields } from "./booking-capacity";

export const offerTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function hashOfferToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function offerPlanningError(job: Prisma.JobGetPayload<{ select: typeof routePlanningFields }>) {
  const schedule = parseMoveSchedule(
    job.scheduledAt ? moveDateKey(job.scheduledAt) : "",
    job.unloadingAt ? moveDateKey(job.unloadingAt) : "",
    job.loadingClock ?? "", job.unloadingClock ?? "",
  );
  return schedule.error ?? bookingPlanError(job);
}

export const offerFields = {
  ...routePlanningFields,
  bookingNumber: true,
  pricingType: true, hourlyRate: true, fixedPrice: true, laborVatPercent: true,
  billByStartedHalfHour: true, paymentMethod: true,
  items: { orderBy: [{ position: "asc" }, { id: "asc" }], select: {
    description: true, quantity: true, unitPrice: true, vatPercent: true,
  } },
} satisfies Prisma.JobSelect;

export function buildOfferSnapshot(job: Prisma.JobGetPayload<{ select: typeof offerFields }>) {
  return {
    version: 1,
    bookingNumber: job.bookingNumber,
    title: job.title,
    fromAddress: job.fromAddress, toAddress: job.toAddress,
    loadingDate: job.scheduledAt ? moveDateKey(job.scheduledAt) : null,
    unloadingDate: (job.unloadingAt ?? job.scheduledAt) ? moveDateKey((job.unloadingAt ?? job.scheduledAt)!) : null,
    loadingClock: job.loadingClock, unloadingClock: job.unloadingClock,
    pricingType: job.pricingType, price: (job.pricingType === "HOURLY" ? job.hourlyRate : job.fixedPrice)?.toFixed(2) ?? null,
    estimatedMinutes: job.estimatedMinutes,
    vatPercent: job.laborVatPercent.toString(),
    billByStartedHalfHour: job.billByStartedHalfHour,
    paymentMethod: job.paymentMethod,
    items: job.items.map(({ description, quantity, unitPrice, vatPercent }) => ({
      description, quantity: quantity.toString(), unitPrice: unitPrice.toFixed(2), vatPercent: vatPercent.toString(),
    })),
  };
}

export function readOfferSnapshot(value: Prisma.JsonValue) {
  if (!value || typeof value !== "object" || Array.isArray(value) || value.version !== 1) return null;
  return value as ReturnType<typeof buildOfferSnapshot>;
}

export function estimateOfferTotal(offer: ReturnType<typeof buildOfferSnapshot>, estimatedMinutes: number | null) {
  const hourly = offer.pricingType === "HOURLY";
  const quantity = hourly && estimatedMinutes !== null && offer.billByStartedHalfHour
    ? roundUpToHalfHour(estimatedMinutes) : hourly ? estimatedMinutes : 1;
  if (quantity === null || offer.price === null) return null;
  return sumPriceLines([
    calculatePriceLine(quantity, offer.price, offer.vatPercent, hourly ? 60 : 1),
    ...offer.items.map(item => calculatePriceLine(item.quantity, item.unitPrice, item.vatPercent)),
  ]).gross;
}

export function isCurrentOffer(job: { updatedAt: Date; offerLinkVersion: Date | null }) {
  return job.offerLinkVersion?.getTime() === job.updatedAt.getTime();
}
