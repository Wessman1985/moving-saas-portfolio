"use server";

import { revalidatePath } from "next/cache";
import { requireSuperadmin } from "../../../lib/access";
import { getPrisma } from "../../../lib/prisma";
import { jobIdPattern } from "../status";

type ReopenState = { error?: string };

export async function reopenStaffTime(jobId: string, userId: string, signature: string, _state: ReopenState): Promise<ReopenState> {
  await requireSuperadmin();
  const signedAt = new Date(signature);
  if (!jobIdPattern.test(jobId) || !userId || !Number.isFinite(signedAt.getTime())) {
    return { error: "Tidrapporten kunde inte öppnas." };
  }

  try {
    const result = await getPrisma().jobTimeReport.updateMany({
      where: { jobId, userId, signedAt, job: { completedAt: { not: null }, assignedStaff: { some: { id: userId } } } },
      data: { signedAt: null },
    });
    if (result.count !== 1) return { error: "Tidrapporten har ändrats. Ladda om sidan." };
  } catch (error) {
    console.error("Kunde inte öppna tidrapport", error);
    return { error: "Tidrapporten kunde inte öppnas. Försök igen." };
  }

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath(`/my-jobs/${jobId}`);
  return {};
}
