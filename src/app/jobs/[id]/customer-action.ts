"use server";

import { requireAdmin } from "../../../lib/access";
import { revalidatePath } from "next/cache";
import { Prisma } from "../../../generated/prisma/client";
import { getPrisma } from "../../../lib/prisma";
import type { CustomerValues } from "../customer-details";
import { readCustomerDetails } from "../customer-validation";
import { jobIdPattern } from "../status";

type CustomerState = { values?: CustomerValues; error?: string; message?: string };

export async function updateCustomerDetails(
  jobId: string,
  customerVersion: string,
  _state: CustomerState,
  formData: FormData,
): Promise<CustomerState> {
  await requireAdmin();
  const version = new Date(customerVersion);
  if (!jobIdPattern.test(jobId) || !Number.isFinite(version.getTime())) {
    return { error: "Ladda om uppdraget och försök igen." };
  }

  const details = readCustomerDetails(formData);
  if (!details.customer) return { values: details.values, error: details.error };

  const { customer, customerReference, values } = details;
  try {
    await getPrisma().$transaction(async (tx) => {
      const job = await tx.job.update({
        where: { id: jobId, status: { in: ["QUOTE", "WORK_ORDER", "COMPLETED"] } },
        data: { customerReference },
        select: { customerId: true },
      });
      await tx.customer.update({
        where: { id: job.customerId, updatedAt: version },
        data: { ...customer, updatedAt: new Date(Math.max(Date.now(), version.getTime() + 1)) },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return { values, error: "Kunduppgifterna eller uppdragets status har ändrats. Ladda om sidan och kontrollera uppgifterna." };
    }
    console.error("Kunde inte spara kunduppgifter", error);
    return { values, error: "Kunduppgifterna kunde inte sparas. Försök igen." };
  }

  revalidatePath("/");
  revalidatePath("/jobs/[id]", "page");
  return { message: "Kunduppgifterna sparades." };
}
