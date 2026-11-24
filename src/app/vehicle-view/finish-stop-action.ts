"use server";

import { revalidatePath } from "next/cache";
import { requireVehicleAccount } from "../../lib/access";
import type { ArrivalStop } from "../../generated/prisma/enums";
import { bookInTransaction } from "../jobs/booking-capacity";
import { jobIdPattern } from "../jobs/status";
import { standardChecklist } from "../jobs/[id]/work-order-checklist";

export async function finishStop(jobId: string, stop: ArrivalStop) {
  const vehicleId = await requireVehicleAccount();
  if (!jobIdPattern.test(jobId) || (stop !== "LOADING" && stop !== "UNLOADING")) {
    return { error: "Arbetsordern eller stoppet kunde inte läsas." };
  }
  const target = standardChecklist[stop === "LOADING" ? 0 : 1];
  try {
    const saved = await bookInTransaction(async tx => {
      const where = { id: jobId, vehicleId, status: "WORK_ORDER" as const };
      const job = await tx.job.findUnique({ where, select: { updatedAt: true } });
      if (!job) return false;
      const existing = await tx.jobChecklistItem.findFirst({
        where: { jobId, label: target.label }, select: { id: true, completedAt: true },
      });
      if (existing?.completedAt) return true;
      const now = new Date();
      const { count } = await tx.job.updateMany({
        where: { ...where, updatedAt: job.updatedAt },
        data: { updatedAt: new Date(Math.max(now.getTime(), job.updatedAt.getTime() + 1)) },
      });
      if (count !== 1) return false;
      if (existing) {
        await tx.jobChecklistItem.update({ where: { id: existing.id }, data: { completedAt: now } });
      } else {
        await tx.jobChecklistItem.create({ data: { jobId, ...target, completedAt: now } });
      }
      const other = standardChecklist[stop === "LOADING" ? 1 : 0];
      const otherItem = await tx.jobChecklistItem.findFirst({ where: { jobId, label: other.label }, select: { id: true } });
      if (!otherItem) await tx.jobChecklistItem.create({ data: { jobId, ...other } });
      return true;
    });
    if (!saved) return { error: "Arbetsordern har ändrats. Öppna körningen igen." };
  } catch {
    return { error: "Stoppet kunde inte avslutas. Försök igen." };
  }
  revalidatePath("/vehicle-view");
  revalidatePath(`/vehicle-view/${jobId}`);
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath(`/my-jobs/${jobId}`);
  return {};
}
