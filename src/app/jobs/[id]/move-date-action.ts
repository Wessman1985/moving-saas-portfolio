"use server";

import { z } from "zod";
import { requireAdmin } from "../../../lib/access";
import { revalidatePath } from "next/cache";
import type { Prisma } from "../../../generated/prisma/client";
import { maxEstimatedMinutes } from "../../../lib/duration";
import { durationSchema } from "../../../lib/duration-validation";
import { parseMoveSchedule } from "../../../lib/move-date";
import { bookingPlanError, bookInTransaction, capacityError, routePlanningFields, truckFields } from "../booking-capacity";
import { jobIdPattern } from "../status";

type MoveDateState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: { version: string; vehicleId: string | null; hasTrailer: boolean; vehicleName: string | null };
};

const dateSchema = z.object({
  loadingDate: z.string("Ange lastningsdatum."),
  unloadingDate: z.string("Ange lossningsdatum."),
  loadingTime: z.string("Ange klockslag för lastning."),
  unloadingTime: z.string("Ange klockslag för lossning."),
}).transform((values, context) => {
  const dates = parseMoveSchedule(values.loadingDate, values.unloadingDate, values.loadingTime, values.unloadingTime);
  if (!dates.error) return dates;
  context.addIssue({ code: "custom", path: [dates.field], message: dates.error });
  return z.NEVER;
});

const travelSchema = z.object({
  from: z.string().trim().max(200, "Använd högst 200 tecken i slutadressen."),
  minutes: z.string("Ange en körtid på 0–780 minuter.")
    .refine(value => !value || /^\d{1,3}$/.test(value) && Number(value) <= 780, "Ange en körtid på 0–780 minuter."),
}).superRefine(({ from, minutes }, context) => {
  if (minutes && !from) context.addIssue({ code: "custom", path: ["from"], message: "Ange föregående slutadress för körtiden." });
  if (from && !minutes) context.addIssue({ code: "custom", path: ["minutes"], message: "Ange körtid för den valda slutadressen." });
}).transform(({ from, minutes }) => ({ from: from || null, minutes: minutes ? Number(minutes) : null }));

const planningSchema = z.object({
  dates: dateSchema,
  loadingDuration: durationSchema(maxEstimatedMinutes),
  unloadingDuration: durationSchema(maxEstimatedMinutes),
  vehicleId: z.string("Välj ett giltigt fordon.").refine(id => !id || jobIdPattern.test(id), "Välj ett giltigt fordon."),
  loadingTravel: travelSchema,
  unloadingTravel: travelSchema,
});

export async function updateMoveDate(
  id: string,
  version: string,
  _state: MoveDateState,
  formData: FormData,
): Promise<MoveDateState> {
  await requireAdmin();
  const updatedAt = new Date(version);
  if (!jobIdPattern.test(id) || !Number.isFinite(updatedAt.getTime())) {
    return { error: "Planeringen kunde inte sparas. Ladda om sidan och försök igen." };
  }
  const readTravel = (prefix: "loading" | "unloading") => ({
    from: formData.get(`${prefix}TravelFrom`) ?? "",
    minutes: formData.get(`${prefix}TravelMinutes`),
  });
  const parsed = planningSchema.safeParse({
    dates: {
      loadingDate: formData.get("loadingDate"), unloadingDate: formData.get("unloadingDate"),
      loadingTime: formData.get("loadingTime"), unloadingTime: formData.get("unloadingTime"),
    },
    loadingDuration: [formData.get("loadingHours"), formData.get("loadingMinutes")],
    unloadingDuration: [formData.get("unloadingHours"), formData.get("unloadingMinutes")],
    vehicleId: formData.get("vehicleId"),
    loadingTravel: readTravel("loading"), unloadingTravel: readTravel("unloading"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path;
      const field = path[0] === "loadingDuration" || path[0] === "unloadingDuration" ? String(path[0]) : path.join(".");
      fieldErrors[field] ??= issue.message;
    }
    return { fieldErrors };
  }
  const { dates, loadingDuration: plannedLoadingMinutes, unloadingDuration: plannedUnloadingMinutes,
    vehicleId, loadingTravel, unloadingTravel } = parsed.data;

  const schedule = {
    scheduledAt: dates.scheduledAt,
    unloadingAt: dates.unloadingAt,
    loadingClock: dates.loadingClock,
    unloadingClock: dates.unloadingClock,
    plannedLoadingMinutes,
    plannedUnloadingMinutes,
    vehicleId: vehicleId || null,
    hasTrailer: Boolean(vehicleId) && formData.get("hasTrailer") === "yes",
    loadingTravelFrom: loadingTravel.from,
    loadingTravelMinutes: loadingTravel.minutes,
    unloadingTravelFrom: unloadingTravel.from,
    unloadingTravelMinutes: unloadingTravel.minutes,
  };
  let saved: MoveDateState["saved"];
  try {
    const error = await bookInTransaction(async (tx) => {
      const where = { id, updatedAt, status: { in: ["QUOTE", "WORK_ORDER"] } } satisfies Prisma.JobWhereInput;
      const job = await tx.job.findFirst({ where, select: { ...routePlanningFields, status: true } });
      const changed = "Uppdraget har ändrats. Ladda om sidan och kontrollera planeringen.";
      if (!job) return changed;
      const vehicle = vehicleId
        ? await tx.vehicle.findUnique({ where: { id: vehicleId }, select: { ...truckFields, name: true } })
        : null;
      if (vehicleId && !vehicle) return "Fordonet finns inte längre. Välj ett annat fordon.";
      if (job.status === "WORK_ORDER") {
        const plan = { ...job, ...schedule, vehicle };
        const error = bookingPlanError(plan) ?? await capacityError(tx, id, plan);
        if (error) return error;
      }
      const nextVersion = new Date(Math.max(Date.now(), updatedAt.getTime() + 1));
      const { count } = await tx.job.updateMany({ where, data: { ...schedule, updatedAt: nextVersion } });
      if (count !== 1) return changed;
      saved = {
        version: nextVersion.toISOString(),
        vehicleId: schedule.vehicleId,
        hasTrailer: schedule.hasTrailer,
        vehicleName: vehicle?.name ?? null,
      };
      return null;
    });
    if (error) return { error };
  } catch (error) {
    console.error("Kunde inte spara planeringen", error);
    return { error: "Planeringen kunde inte sparas. Försök igen." };
  }

  revalidatePath("/");
  revalidatePath(`/jobs/${id}`);
  return { saved };
}
