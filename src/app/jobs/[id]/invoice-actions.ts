"use server";

import { requireAdmin } from "../../../lib/access";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import { getPrisma } from "../../../lib/prisma";
import { jobIdPattern } from "../status";
import { buildInvoiceSnapshot } from "./invoice-snapshot";

export async function prepareInvoice(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  if (!jobIdPattern.test(id)) return { error: "Uppdraget kunde inte hittas." };

  for (let attempt = 0; ; attempt++) {
    try {
      const ready = await getPrisma().$transaction(async (tx) => {
        const job = await tx.job.findUnique({
          where: { id },
          include: {
            customer: true,
            items: { orderBy: [{ position: "asc" }, { id: "asc" }] },
          },
        });
        if (job?.status === "INVOICE_READY") return true;
        if (job?.status !== "APPROVED") return false;

        const preparedAt = new Date();
        const { count } = await tx.job.updateMany({
          where: { id, status: "APPROVED" },
          data: {
            status: "INVOICE_READY",
            invoicePreparedAt: preparedAt,
            invoiceSnapshot: buildInvoiceSnapshot(job, preparedAt),
          },
        });
        return count === 1;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      if (!ready) return { error: "Uppdraget måste vara godkänt för att skapa ett fakturaunderlag." };
      break;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2034" && attempt < 2) continue;
      console.error("Kunde inte skapa fakturaunderlag", error);
      return { error: "Fakturaunderlaget kunde inte skapas. Försök igen." };
    }
  }

  revalidatePath("/");
  revalidatePath(`/jobs/${id}`);
  redirect(`/jobs/${id}/invoice`);
}
