"use server";

import { z } from "zod";
import { requireAdmin, requireSuperadmin } from "../../lib/access";
import { revalidatePath } from "next/cache";
import { Prisma } from "../../generated/prisma/client";
import { getPrisma } from "../../lib/prisma";
import { isLightVehicle, isVehicleType } from "../../lib/vehicle-type";
import type { VehicleType } from "../../generated/prisma/enums";
import { createCredentialUser, prepareCredentials } from "../../lib/credentials";

const vehicleSchema = z.object({
  name: z.string("Ange fordonets namn.").trim().min(1, "Ange fordonets namn.").max(100, "Använd högst 100 tecken i fordonsnamnet."),
  registration: z.string("Ange registreringsnummer.").trim()
    .regex(/^[A-Z0-9]{2,12}$/i, "Ange 2–12 bokstäver eller siffror utan mellanslag.").toUpperCase(),
  heightCm: z.string("Ange fordonets höjd i centimeter.")
    .regex(/^\d{2,3}$/, "Ange fordonets höjd i hela centimeter.").transform(Number)
    .pipe(z.number().int().min(100, "Höjden måste vara minst 100 cm.")),
  grossWeightKg: z.string("Ange totalvikten i kilogram.")
    .regex(/^\d{1,6}$/, "Ange totalvikten i hela kilogram.").transform(Number)
    .pipe(z.number().int().min(1, "Totalvikten måste vara minst 1 kg.")),
  type: z.custom<VehicleType>(isVehicleType, "Välj fordonstyp."),
}).refine(
  ({ type, grossWeightKg }) => (type === "HEAVY_TRUCK") !== isLightVehicle(grossWeightKg),
  { path: ["type"], error: "Välj en fordonstyp som passar totalvikten. B-kategorierna gäller upp till 3 500 kg i fordonsregistret." },
);

export async function createVehicleAccount(vehicleId: string, _state: { error?: string; message?: string }, form: FormData) {
  await requireSuperadmin();
  try {
    const vehicle = await getPrisma().vehicle.findUnique({ where: { id: vehicleId }, select: { name: true, registrationNumber: true } });
    if (!vehicle) return { error: "Fordonet finns inte." };
    form.set("name", `${vehicle.registrationNumber} · ${vehicle.name}`.slice(0, 100));
    const credentials = await prepareCredentials(form);
    if (!credentials) return { error: "Ange en giltig e-postadress och ett lösenord på 12–128 tecken." };
    await createCredentialUser(getPrisma(), credentials, { vehicleId });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "E-postadressen används redan eller fordonet har redan ett konto." };
    }
    return { error: "Fordonskontot kunde inte skapas." };
  }
  revalidatePath("/vehicles");
  return { message: "Fordonskontot skapades." };
}

export async function setVehicleAccountActive(vehicleId: string, active: boolean, _state: { error?: string; message?: string }) {
  await requireSuperadmin();
  try {
    await getPrisma().$transaction(async tx => {
      const account = await tx.user.update({
        where: { vehicleAccessId: vehicleId, role: "vehicle" },
        data: { archivedAt: active ? null : new Date() },
        select: { id: true },
      });
      await tx.session.deleteMany({ where: { userId: account.id } });
    });
  } catch {
    return { error: "Fordonskontot kunde inte uppdateras." };
  }
  revalidatePath("/vehicles");
  return { message: active ? "Fordonskontot aktiverades." : "Fordonskontot stängdes av." };
}

export async function saveVehicle(
  _state: { error?: string; message?: string },
  form: FormData,
): Promise<{ error?: string; message?: string }> {
  await requireAdmin();
  const parsed = vehicleSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { registration: registrationNumber, ...profile } = parsed.data;
  try {
    await getPrisma().vehicle.upsert({
      where: { registrationNumber },
      update: profile,
      create: { registrationNumber, ...profile },
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
      console.error("Kunde inte spara fordonet", error);
    }
    return { error: "Fordonet kunde inte sparas. Försök igen." };
  }

  revalidatePath("/vehicles");
  revalidatePath("/jobs/[id]", "page");
  return { message: "Fordonet sparades." };
}
