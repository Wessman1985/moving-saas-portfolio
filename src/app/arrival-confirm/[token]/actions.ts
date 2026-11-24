"use server";

import { revalidatePath } from "next/cache";
import { arrivalTokenPattern, hashArrivalToken } from "../../../lib/arrival-confirmation";
import { getPrisma } from "../../../lib/prisma";

type ConfirmationState = { message?: string; error?: string };

export async function confirmArrival(token: string, _state: ConfirmationState): Promise<ConfirmationState> {
  if (!arrivalTokenPattern.test(token)) return { error: "Länken är ogiltig eller har redan använts." };
  const confirmationHash = hashArrivalToken(token);
  const db = getPrisma();
  const now = new Date();
  try {
    const arrival = await db.vehicleArrival.findUnique({ where: { confirmationHash }, select: { jobId: true } });
    if (!arrival) return { error: "Länken är ogiltig eller har redan använts." };
    const result = await db.vehicleArrival.updateMany({
      where: { confirmationHash, customerConfirmedAt: null, confirmationExpiresAt: { gt: now } },
      data: { customerConfirmedAt: now, confirmationHash: null, confirmationExpiresAt: null },
    });
    if (result.count !== 1) return { error: "Länken har gått ut eller har redan använts." };
    revalidatePath(`/jobs/${arrival.jobId}`);
    return { message: "Tack! Ankomsten har bekräftats." };
  } catch {
    return { error: "Bekräftelsen kunde inte sparas. Försök igen." };
  }
}
