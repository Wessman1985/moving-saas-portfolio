"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { Prisma } from "../../generated/prisma/client";
import { parseMoveDate } from "../../lib/move-date";
import { getPrisma } from "../../lib/prisma";
import { elevatorLabels } from "../jobs/move-conditions";
import { moveAddressFields } from "../jobs/new/move-addresses";

const contactError = "Ange namn, e-postadress och telefonnummer.";
const moveError = "Kontrollera datum och flyttuppgifter. Meddelandet får vara högst 2 000 tecken.";
const addressError = "Fyll i gatuadress, postnummer och ort för båda adresserna.";
const stairSchema = z.string().regex(/^\d{0,3}$/, moveError);
const elevatorSchema = z.string().refine(value => !value || Object.hasOwn(elevatorLabels, value), moveError);
const requestSchema = z.object({
  ...Object.fromEntries(moveAddressFields.map(({ name, maxLength }) => [
    name, z.string().min(1, addressError).max(maxLength, addressError),
  ])),
  name: z.string().min(1, contactError).max(200, contactError),
  email: z.string().max(254, contactError).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, contactError),
  phone: z.string().min(5, contactError).max(40, contactError).regex(/^[+\d\s().-]+$/, contactError),
  customerType: z.enum(["PRIVATE", "COMPANY"], { error: contactError }),
  organizationNumber: z.string(),
  desiredDate: z.string().refine(value => !value || Boolean(parseMoveDate(value)), moveError),
  stairCount: stairSchema,
  unloadingStairCount: stairSchema,
  elevatorType: elevatorSchema,
  unloadingElevatorType: elevatorSchema,
  notes: z.string().max(2000, moveError),
}).refine(
  ({ customerType, organizationNumber }) => customerType !== "COMPANY" || organizationNumber.length > 0 && organizationNumber.length <= 40,
  { path: ["organizationNumber"], error: "Ange företagets organisationsnummer med högst 40 tecken." },
);

export async function submitQuoteRequest(_state: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  if (field("website")) redirect("/offertforfragan?tack=1");
  const parsed = requestSchema.safeParse({
    ...Object.fromEntries(moveAddressFields.map(({ name }) => [name, field(name)])),
    name: field("name"), email: field("email").toLowerCase(), phone: field("phone"),
    customerType: field("customerType"), organizationNumber: field("organizationNumber"),
    desiredDate: field("desiredDate"), stairCount: field("stairCount"), unloadingStairCount: field("unloadingStairCount"),
    elevatorType: field("elevatorType"), unloadingElevatorType: field("unloadingElevatorType"), notes: field("notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Kontrollera uppgifterna." };
  const { name, email, phone, customerType, desiredDate: date, stairCount: stairs, unloadingStairCount: unloadingStairs,
    elevatorType: elevator, unloadingElevatorType: unloadingElevator, notes } = parsed.data;
  const organizationNumber = customerType === "COMPANY" ? parsed.data.organizationNumber : null;
  try {
    await getPrisma().$transaction(async tx => {
      const recent = await tx.quoteRequest.count({ where: { email, createdAt: { gte: new Date(Date.now() - 60_000) } } });
      if (recent >= 1) return;
      await tx.quoteRequest.create({
        data: {
          name, email, phone, customerType, organizationNumber, notes, desiredDate: date ? new Date(`${date}T00:00:00Z`) : null,
          fromStreet: field("fromStreet"), fromPostalCode: field("fromPostalCode"), fromCity: field("fromCity"),
          toStreet: field("toStreet"), toPostalCode: field("toPostalCode"), toCity: field("toCity"),
          stairCount: stairs ? Number(stairs) : null, elevatorType: (elevator || null) as keyof typeof elevatorLabels | null,
          hasBasement: field("hasBasement") === "yes",
          hasAttic: field("hasAttic") === "yes",
          unloadingStairCount: unloadingStairs ? Number(unloadingStairs) : null,
          unloadingElevatorType: (unloadingElevator || null) as keyof typeof elevatorLabels | null,
          unloadingHasBasement: field("unloadingHasBasement") === "yes",
          unloadingHasAttic: field("unloadingHasAttic") === "yes",
          hasHeavyLifting: field("hasHeavyLifting") === "yes",
        },
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")) {
      return { error: "Förfrågan kunde inte skickas. Försök igen." };
    }
    return { error: "Förfrågan kunde inte skickas just nu. Försök igen strax." };
  }
  redirect("/offertforfragan?tack=1");
}
