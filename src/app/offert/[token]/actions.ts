"use server";

import { revalidatePath } from "next/cache";
import { bookInTransaction, capacityError, routePlanningFields } from "../../jobs/booking-capacity";
import { hashOfferToken, isCurrentOffer, offerPlanningError, offerTokenPattern, readOfferSnapshot } from "../../jobs/offer-link";

type AcceptanceState = { error?: string; accepted?: boolean };
const invalidLink = "Offertlänken är inte längre giltig. Kontakta flyttfirman för en aktuell offert.";

export async function acceptOffer(token: string, _state: AcceptanceState): Promise<AcceptanceState> {
  if (!offerTokenPattern.test(token)) return { error: invalidLink };
  const hash = hashOfferToken(token);
  let accepted: { id: string } | { error: string };
  try {
    accepted = await bookInTransaction(async tx => {
      const job = await tx.job.findUnique({
        where: { offerLinkHash: hash, status: "QUOTE", quoteStatus: "SENT", offerLinkExpiresAt: { gt: new Date() } },
        select: { ...routePlanningFields, id: true, updatedAt: true, offerLinkVersion: true, paymentMethod: true, offerSnapshot: true },
      });
      const offer = job ? readOfferSnapshot(job.offerSnapshot) : null;
      if (!job || !job.paymentMethod || !offer || !isCurrentOffer(job)) return { error: invalidLink };
      if (offerPlanningError(job) || await capacityError(tx, job.id, job)) {
        return { error: "Den föreslagna tiden kunde inte bokas. Kontakta flyttfirman för en ny tid." };
      }

      const now = new Date();
      const { count } = await tx.job.updateMany({
        where: { id: job.id, status: "QUOTE", quoteStatus: "SENT", updatedAt: job.updatedAt,
          offerLinkHash: hash, offerLinkExpiresAt: { gt: now } },
        data: {
          status: "WORK_ORDER", quoteStatus: "ACCEPTED", quoteAcceptedAt: now, quoteAcceptedOnline: true,
          offerSnapshot: { ...offer, estimatedMinutes: offer.estimatedMinutes ?? job.estimatedMinutes },
        },
      });
      return count === 1 ? { id: job.id } : { error: invalidLink };
    });
  } catch {
    return { error: "Offerten kunde inte accepteras just nu. Försök igen." };
  }
  if ("error" in accepted) return { error: accepted.error };
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/jobs/search");
  revalidatePath("/vehicle-view");
  revalidatePath(`/jobs/${accepted.id}`);
  return { accepted: true };
}
