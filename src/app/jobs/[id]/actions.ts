"use server";

import { requireAdmin } from "../../../lib/access";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPrisma } from "../../../lib/prisma";
import { bookInTransaction, capacityError, routePlanningFields } from "../booking-capacity";
import { offerPlanningError } from "../offer-link";
import { jobIdPattern } from "../status";
import { isPaymentMethod } from "../payment-method";

type QuoteActionState = { error?: string; message?: string };

export async function updateQuote(
  id: string,
  _previous: QuoteActionState,
  formData: FormData,
): Promise<QuoteActionState> {
  await requireAdmin();
  const intent = formData.get("intent");
  if (!jobIdPattern.test(id) || (intent !== "send" && intent !== "accept" && intent !== "delete" && intent !== "save-payment")) {
    return { error: "Åtgärden kunde inte utföras." };
  }
  if (intent === "delete") {
    try {
      const { count } = await getPrisma().job.deleteMany({ where: { id, status: "QUOTE" } });
      if (count !== 1) return { error: "Offerten finns inte längre eller har blivit en arbetsorder." };
    } catch {
      return { error: "Offerten kunde inte tas bort. Försök igen." };
    }
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/jobs/search");
    revalidatePath(`/jobs/${id}`);
    redirect("/?deleted=quote");
  }

  const paymentMethod = formData.get("paymentMethod");
  if (!isPaymentMethod(paymentMethod)) return { error: "Välj betalningssätt för offerten." };
  const now = new Date();
  const sending = intent === "send";
  try {
    const changed = "Offertens status har ändrats. Kontrollera aktuell status.";
    if (intent === "save-payment") {
      const { count } = await getPrisma().job.updateMany({ where: { id, status: "QUOTE" }, data: { paymentMethod } });
      if (count !== 1) return { error: changed };
      revalidatePath(`/jobs/${id}`);
      return { message: "Betalningssättet sparades." };
    } else if (sending) {
      const { count } = await getPrisma().job.updateMany({
        where: { id, status: "QUOTE", quoteStatus: "DRAFT" },
        data: { quoteStatus: "SENT", quoteSentAt: now, paymentMethod },
      });
      if (count !== 1) return { error: changed };
    } else {
      const error = await bookInTransaction(async (tx) => {
        const job = await tx.job.findUnique({
          where: { id, status: "QUOTE" },
          select: routePlanningFields,
        });
        if (!job) return changed;
        const error = offerPlanningError(job) ?? await capacityError(tx, id, job);
        if (error) return error;

        const { count } = await tx.job.updateMany({
          where: { id, status: "QUOTE", quoteStatus: { in: ["DRAFT", "SENT"] } },
          data: { status: "WORK_ORDER", quoteStatus: "ACCEPTED", quoteAcceptedAt: now, paymentMethod, offerLinkHash: null },
        });
        return count === 1 ? null : changed;
      });
      if (error) return { error };
    }

    revalidatePath("/");
    revalidatePath(`/jobs/${id}`);

    return { message: sending ? "Offerten markerades som skickad." : "Offerten accepterades och blev en arbetsorder." };
  } catch (error) {
    console.error("Kunde inte uppdatera offertens status", error);
    return { error: "Offertens status kunde inte sparas. Försök igen." };
  }
}
