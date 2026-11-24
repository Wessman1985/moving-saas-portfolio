"use server";

import { requireAdmin } from "../../lib/access";
import { parseMoveDate } from "../../lib/move-date";
import { getPrisma } from "../../lib/prisma";
import { remainingVehicleTime } from "../jobs/booking-capacity";
import { jobIdPattern } from "../jobs/status";

export async function getVehicleAvailability(jobId: string, dates: string[]) {
  await requireAdmin();
  if (!jobIdPattern.test(jobId) || !Array.isArray(dates) || dates.length < 1 || dates.length > 2
    || dates.some(date => typeof date !== "string" || !parseMoveDate(date))) {
    return { error: "Välj ett giltigt datum för att se kvarvarande tid." };
  }
  try {
    return { vehicles: await remainingVehicleTime(getPrisma(), jobId, [...new Set(dates)]) };
  } catch {
    return { error: "Kvarvarande tid kunde inte hämtas." };
  }
}
