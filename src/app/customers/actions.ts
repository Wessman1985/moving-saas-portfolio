"use server";

import { requireAdmin } from "../../lib/access";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../generated/prisma/client";
import { getPrisma } from "../../lib/prisma";
import type { CustomerValues } from "../jobs/customer-details";
import { readCustomerDetails } from "../jobs/customer-validation";
import { jobIdPattern } from "../jobs/status";

type CustomerState = { error?: string; values?: CustomerValues; warning?: string };

function refreshCustomers() {
  revalidatePath("/customers");
  revalidatePath("/");
  revalidatePath("/jobs/new");
  revalidatePath("/jobs/[id]", "page");
}

export async function saveCustomer(
  target: { id: string; version: string } | null,
  _state: CustomerState,
  form: FormData,
): Promise<CustomerState> {
  await requireAdmin();
  const { customer, values, error } = readCustomerDetails(form);
  const rawWarning = form.get("bookingWarning");
  const warning = typeof rawWarning === "string" ? rawWarning.trim() : "";
  if (!customer) return { values, error, warning };
  if (warning.length > 500) return { values, warning, error: "Bokningsvarningen får innehålla högst 500 tecken." };

  try {
    if (target) {
      const updatedAt = new Date(target.version);
      if (!jobIdPattern.test(target.id) || !Number.isFinite(updatedAt.getTime())) {
        return { values, warning, error: "Ladda om kundsidan och försök igen." };
      }
      await getPrisma().customer.update({
        where: { id: target.id, updatedAt },
        data: { ...customer, bookingWarning: warning || null, updatedAt: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)) },
      });
    } else {
      await getPrisma().customer.create({ data: { ...customer, bookingWarning: warning || null } });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return { values, warning, error: "Kunden har ändrats eller tagits bort. Ladda om sidan innan du sparar igen." };
    }
    console.error("Kunde inte spara kunden", error);
    return { values, warning, error: "Kunden kunde inte sparas. Försök igen." };
  }

  refreshCustomers();
  redirect(target ? "/customers?result=updated" : "/customers?result=created");
}

export async function deleteCustomer(
  target: { id: string; version: string },
  _state: CustomerState,
): Promise<CustomerState> {
  await requireAdmin();
  const updatedAt = new Date(target.version);
  if (!jobIdPattern.test(target.id) || !Number.isFinite(updatedAt.getTime())) {
    return { error: "Ladda om kundsidan och försök igen." };
  }

  const linked = "Kunden är kopplad till uppdrag och kan inte raderas.";
  try {
    const db = getPrisma();
    const { count } = await db.customer.deleteMany({
      where: { id: target.id, updatedAt, jobs: { none: {} } },
    });
    if (count === 0) {
      const customer = await db.customer.findUnique({
        where: { id: target.id },
        select: { _count: { select: { jobs: true } } },
      });
      return { error: customer?._count.jobs ? linked : "Kunden har ändrats eller tagits bort. Ladda om sidan." };
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { error: linked };
    }
    console.error("Kunde inte radera kunden", error);
    return { error: "Kunden kunde inte raderas. Försök igen." };
  }

  refreshCustomers();
  redirect("/customers?result=deleted");
}

export async function setCustomerArchived(
  target: { id: string; version: string },
  archive: boolean,
  _state: CustomerState,
): Promise<CustomerState> {
  await requireAdmin();
  const updatedAt = new Date(target.version);
  if (!jobIdPattern.test(target.id) || !Number.isFinite(updatedAt.getTime())) {
    return { error: "Ladda om kundsidan och försök igen." };
  }

  try {
    const now = new Date(Math.max(Date.now(), updatedAt.getTime() + 1));
    const { count } = await getPrisma().customer.updateMany({
      where: { id: target.id, updatedAt, archivedAt: archive ? null : { not: null } },
      data: { archivedAt: archive ? now : null, updatedAt: now },
    });
    if (count !== 1) return { error: "Kunden har ändrats. Ladda om sidan och försök igen." };
  } catch (error) {
    console.error("Kunde inte ändra kundens arkivstatus", error);
    return { error: "Ändringen kunde inte sparas. Försök igen." };
  }

  refreshCustomers();
  redirect(archive ? "/customers?result=archived" : "/customers?result=restored");
}
