"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../lib/access";
import { getPrisma } from "../../../lib/prisma";
import { buildOfferSnapshot, hashOfferToken, offerFields, offerPlanningError } from "../offer-link";
import { jobIdPattern } from "../status";

export async function createOfferLink(id: string) {
  await requireAdmin();
  if (!jobIdPattern.test(id)) return { error: "Offerten hittades inte." };
  const token = randomBytes(32).toString("base64url");
  try {
    const db = getPrisma();
    const job = await db.job.findUnique({
      where: { id, status: "QUOTE" },
      select: { ...offerFields, updatedAt: true, quoteSentAt: true },
    });
    if (!job) return { error: "Offerten är inte längre öppen." };
    const snapshot = buildOfferSnapshot(job);
    if (!snapshot.paymentMethod) return { error: "Spara betalningssätt innan du skapar offertlänken." };
    if (snapshot.price === null) return { error: "Offerten saknar pris." };
    const planningError = offerPlanningError(job);
    if (planningError) return { error: planningError };
    const now = new Date();
    const version = new Date(Math.max(now.getTime(), job.updatedAt.getTime() + 1));
    const { count } = await db.job.updateMany({
      where: { id, status: "QUOTE", updatedAt: job.updatedAt },
      data: {
        quoteStatus: "SENT", quoteSentAt: job.quoteSentAt ?? now,
        offerSnapshot: snapshot, updatedAt: version, offerLinkVersion: version,
        offerLinkHash: hashOfferToken(token), offerLinkExpiresAt: new Date(now.getTime() + 7 * 86_400_000),
      },
    });
    if (count !== 1) return { error: "Offerten ändrades. Skapa länken på nytt." };
  } catch {
    return { error: "Offertlänken kunde inte skapas. Försök igen." };
  }
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/jobs/search");
  revalidatePath(`/jobs/${id}`);
  return { path: `/offert/${token}` };
}
