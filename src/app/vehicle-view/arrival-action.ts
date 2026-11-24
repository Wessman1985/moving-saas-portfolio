"use server";

import { revalidatePath } from "next/cache";
import type { ArrivalStop } from "../../generated/prisma/enums";
import { requireVehicleAccount } from "../../lib/access";
import { getPrisma } from "../../lib/prisma";
import { locateStreetAddress } from "../../lib/truck-routing";
import { jobIdPattern } from "../jobs/status";

export async function recordArrival(jobId: string, stop: ArrivalStop, latitude: number, longitude: number, accuracy: number) {
  const vehicleId = await requireVehicleAccount();
  const recordedAt = new Date();
  if (!jobIdPattern.test(jobId) || (stop !== "LOADING" && stop !== "UNLOADING")
    || ![latitude, longitude, accuracy].every(Number.isFinite)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy < 0 || accuracy > 100000) {
    return { error: "Positionen kunde inte läsas. Försök igen." };
  }

  const db = getPrisma();
  const where = { id: jobId, vehicleId, status: "WORK_ORDER" as const };
  const select = { fromAddress: true, toAddress: true, vehicle: { select: { name: true, registrationNumber: true } } };
  const key = { jobId, vehicleId, stop };
  try {
    const job = await db.job.findUnique({ where, select });
    if (!job?.vehicle) return { error: "Arbetsordern är inte längre tilldelad fordonet." };
    const address = stop === "LOADING" ? job.fromAddress : job.toAddress;
    const known = await locateStreetAddress(address);
    let distance: number | null = null;
    if (known) {
      const rad = Math.PI / 180;
      const haversine = Math.sin((known.lat - latitude) * rad / 2) ** 2
        + Math.cos(latitude * rad) * Math.cos(known.lat * rad) * Math.sin((known.lng - longitude) * rad / 2) ** 2;
      distance = 12_742_000 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, haversine))));
    }

    const saved = await db.$transaction(async tx => {
      const current = await tx.job.findUnique({ where, select });
      if (!current?.vehicle || (stop === "LOADING" ? current.fromAddress : current.toAddress) !== address) return false;
      await tx.vehicleArrival.upsert({
        where: { jobId_vehicleId_stop: key },
        create: {
          ...key, recordedAt, address, latitude, longitude, accuracy, distance,
          vehicleName: `${current.vehicle.name} · ${current.vehicle.registrationNumber}`,
        },
        update: {},
      });
      return true;
    }, { isolationLevel: "Serializable" });
    if (!saved) return { error: "Arbetsordern ändrades. Öppna den igen och försök på nytt." };
  } catch {
    return { error: "Ankomsten kunde inte sparas. Försök igen." };
  }
  revalidatePath("/vehicle-view");
  revalidatePath(`/vehicle-view/${jobId}`);
  revalidatePath(`/jobs/${jobId}`);
  return { success: true };
}
