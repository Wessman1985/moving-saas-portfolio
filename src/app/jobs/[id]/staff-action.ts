"use server";

import { requireAdmin } from "../../../lib/access";
import { revalidatePath } from "next/cache";
import { Prisma } from "../../../generated/prisma/client";
import { getPrisma } from "../../../lib/prisma";
import { jobIdPattern } from "../status";

type State = { message?: string; error?: string };

export async function assignStaff(id: string, version: string, _state: State, form: FormData): Promise<State> {
  await requireAdmin();
  const updatedAt = new Date(version);
  if (!jobIdPattern.test(id) || !Number.isFinite(updatedAt.getTime())) {
    return { error: "Ladda om uppdraget och försök igen." };
  }

  const selected = new Set<string>();
  for (const value of form.getAll("staffId")) {
    if (typeof value !== "string" || !value) return { error: "Kontrollera valda personer." };
    selected.add(value);
  }
  const ids = Array.from(selected);
  try {
    const saved = await getPrisma().$transaction(async (tx) => {
      if (ids.length && await tx.user.count({
        where: { id: { in: ids }, role: "staff", archivedAt: null },
      }) !== ids.length) return false;
      const archived = await tx.user.findMany({
        where: { archivedAt: { not: null }, assignedJobs: { some: { id } } },
        select: { id: true },
      });
      await tx.job.update({
        where: { id, updatedAt, status: { in: ["QUOTE", "WORK_ORDER"] } },
        data: {
          assignedStaff: { set: [...ids.map((userId) => ({ id: userId })), ...archived] },
          updatedAt: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)),
        },
        select: { id: true },
      });
      return true;
    }, { isolationLevel: "Serializable" });
    if (!saved) return { error: "En vald person finns inte längre. Ladda om sidan." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return { error: "Uppdraget eller personalen har ändrats. Ladda om sidan och försök igen." };
    }
    console.error("Kunde inte spara personal", error);
    return { error: "Personalen kunde inte tilldelas. Försök igen." };
  }

  revalidatePath("/");
  revalidatePath("/jobs/search");
  revalidatePath(`/jobs/${id}`);
  return { message: "Personalen sparades." };
}
