"use server";

import { z } from "zod";
import type { PaymentMethod } from "../../../generated/prisma/enums";
import { requireAdmin } from "../../../lib/access";
import { maxEstimatedMinutes, parseDuration } from "../../../lib/duration";
import { redirect } from "next/navigation";
import { parseMoveSchedule } from "../../../lib/move-date";
import { getPrisma } from "../../../lib/prisma";

import type { CustomerValues } from "../customer-details";
import { readCustomerDetails } from "../customer-validation";
import { elevatorLabels, moveConditionChecks, unloadingConditionChecks } from "../move-conditions";
import { jobIdPattern } from "../status";
import { isPaymentMethod } from "../payment-method";
import { formatMoveAddress, moveAddressFields } from "./move-addresses";

const fields = [
  "title", ...moveAddressFields.map(({ name }) => name),
  "areaSquareMeters", "stairCount", "elevatorType", ...moveConditionChecks.map(([name]) => name),
  "unloadingStairCount", "unloadingElevatorType", ...unloadingConditionChecks.map(([name]) => name),
  "vehicleId", "hasTrailer",
  "pricingType", "price", "paymentMethod", "estimatedHours", "estimatedMinutes", "loadingDate", "unloadingDate", "loadingTime", "unloadingTime",
] as const;

type Field = (typeof fields)[number];

const stairsSchema = z.string().regex(/^\d{0,6}$/, "Ange antal trappor som ett heltal på minst 0.");
const elevatorSchema = z.string().refine(value => !value || Object.hasOwn(elevatorLabels, value), "Välj en hisstyp i listan.");
const quoteSchema = z.object({
  ...Object.fromEntries(moveAddressFields.map(({ name, label, maxLength }) => [
    name, z.string().min(1, `Fyll i ${label.toLowerCase()}.`).max(maxLength, `Använd högst ${maxLength} tecken.`),
  ])),
  title: z.string().min(1, "Ange ett namn på uppdraget.").max(200, "Använd högst 200 tecken."),
  pricingType: z.enum(["FIXED", "HOURLY"], { error: "Välj fastpris eller timpris." }),
  paymentMethod: z.custom<PaymentMethod>(isPaymentMethod, "Välj betalningssätt."),
  price: z.string().transform(value => value.replace(",", "."))
    .pipe(z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Ange ett pris med högst två decimaler, till exempel 950,50.")),
  areaSquareMeters: z.string().transform(value => value.replace(",", ".")).refine(
    value => !value || /^\d{1,6}(\.\d{1,2})?$/.test(value) && Number(value) > 0,
    "Ange en yta större än 0 med högst två decimaler.",
  ),
  stairCount: stairsSchema,
  unloadingStairCount: stairsSchema,
  elevatorType: elevatorSchema,
  unloadingElevatorType: elevatorSchema,
});

export type QuoteFormState = {
  values?: Partial<Record<Field, string>>;
  customerValues?: CustomerValues;
  errors?: Partial<Record<Field | "duration", string>>;
  message?: string;
};

export async function createQuote(
  _previous: QuoteFormState,
  formData: FormData,
): Promise<QuoteFormState> {
  await requireAdmin();
  const values = Object.fromEntries(fields.map((field) => {
    const value = formData.get(field);
    return [field, typeof value === "string" ? value.trim() : ""];
  })) as Record<Field, string>;

  const details = readCustomerDetails(formData);
  const customerValues = details.values;
  const errors: QuoteFormState["errors"] = {};
  const parsed = quoteSchema.safeParse(values);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string") errors[field as Field] ??= issue.message;
    }
  }

  const estimatedMinutes = parseDuration(values.estimatedHours, values.estimatedMinutes, maxEstimatedMinutes);
  if (estimatedMinutes === undefined) {
    errors.duration = "Ange hela timmar och 0–59 minuter.";
  } else if ((values.pricingType === "HOURLY" || estimatedMinutes !== null) && !estimatedMinutes) {
    errors.duration = "Ange en uppskattad tid på minst en minut.";
  }

  if (!parsed.success || Object.keys(errors).length) return { values, customerValues, errors };
  const { pricingType, price, areaSquareMeters: area, paymentMethod } = parsed.data;

  const vehicleId = values.vehicleId;
  if (vehicleId && !jobIdPattern.test(vehicleId)) {
    return { values, customerValues, message: "Välj ett giltigt fordon." };
  }

  const customerId = formData.get("existingCustomerId");
  const requestId = formData.get("quoteRequestId");
  if (requestId !== null && (typeof requestId !== "string" || !jobIdPattern.test(requestId))) {
    return { values, customerValues, message: "Öppna offertförfrågan på nytt." };
  }
  if (customerId !== null && (typeof customerId !== "string" || !jobIdPattern.test(customerId))) {
    return { values, customerValues, message: "Välj kunden på nytt." };
  }
  if (!customerId && !details.customer) return { values, customerValues, message: details.error };

  const dates = parseMoveSchedule(
    values.loadingDate, values.unloadingDate || values.loadingDate, values.loadingTime, values.unloadingTime,
  );
  if (dates.error) return { values, customerValues, message: dates.error };

  try {
    const db = getPrisma();
    const request = requestId ? await db.quoteRequest.findUnique({
      where: { id: requestId }, select: { notes: true, job: { select: { id: true } } },
    }) : null;
    if (requestId && (!request || request.job)) {
      return { values, customerValues, message: "Förfrågan finns inte längre eller har redan en offert." };
    }
    if (vehicleId && !await db.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true } })) {
      return { values, customerValues, message: "Fordonet finns inte längre. Välj ett annat fordon." };
    }
    const existing = customerId
      ? await db.customer.findUnique({ where: { id: customerId, archivedAt: null }, select: { id: true, type: true } })
      : null;
    if (customerId && !existing) {
      return { values, customerValues, message: "Kunden har arkiverats eller tagits bort. Välj en aktiv kund." };
    }

    const reference = existing
      ? (existing.type === "COMPANY" ? customerValues.customerReference : null)
      : details.customerReference;
    if (reference && reference.length > 100) {
      return { values, customerValues, message: "Er referens får innehålla högst 100 tecken." };
    }
    await db.job.create({
      data: {
        title: values.title,
        quoteRequest: requestId ? { connect: { id: requestId } } : undefined,
        notes: request?.notes || null,
        vehicle: vehicleId ? { connect: { id: vehicleId } } : undefined,
        hasTrailer: Boolean(vehicleId) && values.hasTrailer === "yes",
        customer: existing ? { connect: { id: existing.id, archivedAt: null } } : { create: details.customer },
        customerReference: reference || null,
        fromAddress: formatMoveAddress(values.fromStreet, values.fromPostalCode, values.fromCity),
        toAddress: formatMoveAddress(values.toStreet, values.toPostalCode, values.toCity),
        areaSquareMeters: area || null,
        stairCount: values.stairCount ? Number(values.stairCount) : null,
        unloadingStairCount: values.unloadingStairCount ? Number(values.unloadingStairCount) : null,
        elevatorType: (values.elevatorType || null) as keyof typeof elevatorLabels | null,
        unloadingElevatorType: (values.unloadingElevatorType || null) as keyof typeof elevatorLabels | null,
        unloadingHasBasement: values.unloadingHasBasement === "yes",
        unloadingHasAttic: values.unloadingHasAttic === "yes",
        hasBasement: values.hasBasement === "yes",
        hasAttic: values.hasAttic === "yes",
        hasHeavyLifting: values.hasHeavyLifting === "yes",
        scheduledAt: dates.scheduledAt,
        unloadingAt: dates.unloadingAt,
        loadingClock: dates.loadingClock,
        unloadingClock: dates.unloadingClock,
        pricingType,
        billByStartedHalfHour: pricingType === "HOURLY",
        paymentMethod,
        fixedPrice: pricingType === "FIXED" ? price : null,
        hourlyRate: pricingType === "HOURLY" ? price : null,
        estimatedMinutes,
        laborVatPercent: "25",
      },
    });
  } catch {
    return { values, customerValues, message: "Offerten kunde inte sparas. Försök igen." };
  }

  redirect("/?created=quote");
}
