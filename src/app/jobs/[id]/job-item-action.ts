"use server";

import { requireAdmin } from "../../../lib/access";
import { revalidatePath } from "next/cache";
import { getPrisma } from "../../../lib/prisma";
import { jobIdPattern } from "../status";

export type JobItemFields = {
  description: string;
  quantity: string;
  unitPrice: string;
  vatPercent: string;
};

type JobItemState = { values?: JobItemFields; error?: string; message?: string };

export async function saveJobItem(
  jobId: string,
  version: string,
  itemId: string | null,
  _previous: JobItemState,
  formData: FormData,
): Promise<JobItemState> {
  await requireAdmin();
  const intent = formData.get("intent");
  if (!jobIdPattern.test(jobId) || (itemId !== null && !jobIdPattern.test(itemId)) ||
      (intent !== "save" && !(intent === "remove" && itemId !== null))) {
    return { error: "Åtgärden kunde inte utföras." };
  }

  const updatedAt = new Date(version);
  if (!Number.isFinite(updatedAt.getTime())) return { error: "Ladda om arbetsordern och försök igen." };

  const read = (field: keyof JobItemFields) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  const values = {
    description: read("description"),
    quantity: read("quantity"),
    unitPrice: read("unitPrice"),
    vatPercent: read("vatPercent"),
  };
  const data = {
    description: values.description,
    quantity: values.quantity.replace(",", "."),
    unitPrice: values.unitPrice.replace(",", "."),
    vatPercent: values.vatPercent.replace(",", "."),
  };

  if (intent === "save") {
    if (!data.description || data.description.length > 200) {
      return { values, error: "Ange en beskrivning på högst 200 tecken." };
    }
    if (!/^\d{1,7}(\.\d{1,3})?$/.test(data.quantity) || Number(data.quantity) <= 0) {
      return { values, error: "Ange ett antal större än 0 med högst tre decimaler." };
    }
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(data.unitPrice)) {
      return { values, error: "Ange ett à-pris på minst 0 med högst två decimaler." };
    }
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(data.vatPercent) || Number(data.vatPercent) > 100) {
      return { values, error: "Ange en momssats mellan 0 och 100 med högst två decimaler." };
    }
  }

  try {
    const saved = await getPrisma().$transaction(async (tx) => {
      // Serialize changes with work-order approval and reject stale forms.
      const { count } = await tx.job.updateMany({
        where: { id: jobId, status: { in: ["WORK_ORDER", "COMPLETED"] }, updatedAt },
        data: { updatedAt: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)) },
      });
      if (count === 0) return false;

      if (itemId === null) {
        const latest = await tx.jobItem.findFirst({
          where: { jobId },
          orderBy: { position: "desc" },
          select: { position: true },
        });
        const position = Math.min((latest?.position ?? -1) + 1, 2147483647);
        await tx.jobItem.create({ data: { ...data, jobId, position } });
        return true;
      }

      const where = { id: itemId, jobId };
      const result = intent === "remove"
        ? await tx.jobItem.deleteMany({ where })
        : await tx.jobItem.updateMany({ where, data });
      return result.count === 1;
    });

    if (!saved) {
      revalidatePath(`/jobs/${jobId}`);
      return { values, error: "Arbetsordern eller raden har ändrats. Kontrollera uppgifterna innan du försöker igen." };
    }
  } catch (error) {
    console.error("Kunde inte spara materialrad", error);
    return { values, error: "Raden kunde inte sparas. Försök igen." };
  }

  revalidatePath(`/jobs/${jobId}`);
  return { message: itemId === null ? "Raden lades till." : "Raden sparades." };
}
