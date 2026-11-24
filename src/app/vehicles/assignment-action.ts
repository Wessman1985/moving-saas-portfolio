"use server";

import { requireAdmin } from "../../lib/access";
import { revalidatePath } from "next/cache";
import type { Prisma } from "../../generated/prisma/client";
import { bookingPlanError, bookInTransaction, capacityError, routePlanningFields, truckFields } from "../jobs/booking-capacity";
import { jobIdPattern } from "../jobs/status";

type State = { message?: string; error?: string };

export async function assignVehicle(
  jobId: string,
  version: string,
  _state: State,
  form: FormData,
): Promise<State> {
  await requireAdmin();
  const id = form.get("vehicleId");
  const updatedAt = new Date(version);
  if (!jobIdPattern.test(jobId) || !Number.isFinite(updatedAt.getTime()) ||
      typeof id !== "string" || (id && !jobIdPattern.test(id))) {
    return { error: "Välj ett giltigt fordon." };
  }

  const vehicleId = id || null;
  const hasTrailer = Boolean(vehicleId) && form.get("hasTrailer") === "yes";
  const changed = "Uppdraget har ändrats eller stängts. Sök fram det på nytt.";
  try {
    const error = await bookInTransaction(async (tx) => {
      const where = { id: jobId, updatedAt, status: { in: ["QUOTE", "WORK_ORDER"] } } satisfies Prisma.JobWhereInput;
      const job = await tx.job.findFirst({
        where,
        select: { ...routePlanningFields, status: true, vehicleId: true },
      });
      if (!job) return changed;
      if (job.vehicleId === vehicleId && job.hasTrailer === hasTrailer) return null;

      const vehicle = vehicleId ? await tx.vehicle.findUnique({
        where: { id: vehicleId }, select: truckFields,
      }) : null;
      if (vehicleId && !vehicle) return "Fordonet finns inte längre.";

      if (job.status === "WORK_ORDER") {
        const conflict = bookingPlanError(job) ?? await capacityError(tx, jobId, { ...job, vehicleId, vehicle, hasTrailer });
        if (conflict) return conflict;
      }

      const { count } = await tx.job.updateMany({ where, data: { vehicleId, hasTrailer } });
      return count === 1 ? null : changed;
    });

    if (error) return { error };
  } catch (error) {
    console.error("Kunde inte koppla fordon till uppdrag", error);
    return { error: "Fordonskopplingen kunde inte sparas. Försök igen." };
  }

  revalidatePath("/vehicles");
  revalidatePath(`/jobs/${jobId}`);
  return { message: vehicleId ? "Fordonet kopplades till uppdraget." : "Fordonskopplingen togs bort." };
}
