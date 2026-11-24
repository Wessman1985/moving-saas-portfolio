"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../lib/access";
import { hashArrivalToken } from "../../../lib/arrival-confirmation";
import { getPrisma } from "../../../lib/prisma";
import type { ArrivalStop } from "../../../generated/prisma/enums";
import { jobIdPattern } from "../status";

export async function createArrivalLink(jobId: string, vehicleId: string, stop: ArrivalStop) {
  await requireAdmin();
  if (!jobIdPattern.test(jobId) || !jobIdPattern.test(vehicleId) || (stop !== "LOADING" && stop !== "UNLOADING")) {
    return { error: "Ankomstregistreringen hittades inte." };
  }
  const token = randomBytes(32).toString("base64url");
  try {
    const { count } = await getPrisma().vehicleArrival.updateMany({
      where: { jobId, vehicleId, stop, customerConfirmedAt: null },
      data: {
        confirmationHash: hashArrivalToken(token),
        confirmationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    if (count !== 1) return { error: "Ankomsten är redan bekräftad eller finns inte längre." };
  } catch {
    return { error: "Länken kunde inte skapas. Försök igen." };
  }
  revalidatePath(`/jobs/${jobId}`);
  return { path: `/arrival-confirm/${token}` };
}
