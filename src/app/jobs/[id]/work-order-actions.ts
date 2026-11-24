"use server";

import type { Prisma } from "../../../generated/prisma/client";
import { requireAdmin } from "../../../lib/access";
import { revalidatePath } from "next/cache";
import { maxActualMinutes, parseDuration } from "../../../lib/duration";
import { getPrisma } from "../../../lib/prisma";
import { jobIdPattern } from "../status";
import { standardChecklist, standardChecklistKey } from "./work-order-checklist";

type WorkOrderState = { error?: string; message?: string };

export async function saveWorkOrder(
  id: string,
  version: string,
  _previous: WorkOrderState,
  formData: FormData,
): Promise<WorkOrderState> {
  await requireAdmin();
  const intent = formData.get("intent");
  const updatedAt = new Date(version);
  if (!jobIdPattern.test(id) || !Number.isFinite(updatedAt.getTime()) ||
      (intent !== "save" && intent !== "complete" && intent !== "approve")) {
    return { error: "Åtgärden kunde inte utföras." };
  }

  const approving = intent === "approve";
  const completing = intent === "complete";
  const hours = formData.get("actualHours");
  const minutes = formData.get("actualMinutes");
  const actualMinutes = typeof hours === "string" && typeof minutes === "string"
    ? parseDuration(hours, minutes, maxActualMinutes)
    : undefined;
  if (actualMinutes === undefined) {
    return { error: "Ange hela timmar och 0–59 minuter för faktisk arbetstid." };
  }

  const name = formData.get("approvedByName");
  const approvedByName = typeof name === "string" ? name.trim() : "";
  if (approving && (formData.get("customerConfirmed") !== "yes" ||
      !approvedByName || approvedByName.length > 200)) {
    return { error: "Bekräfta kundens godkännande och ange kundens namn (högst 200 tecken)." };
  }

  const checked = new Set(formData.getAll("completedItem"));
  const now = new Date();
  let result: "saved" | "changed" | "missing-time";

  try {
    result = await getPrisma().$transaction(async (tx) => {
      const where = {
        id, updatedAt,
        status: { in: approving ? ["COMPLETED"] : completing ? ["WORK_ORDER"] : ["WORK_ORDER", "COMPLETED"] },
      } satisfies Prisma.JobWhereInput;
      const job = await tx.job.findFirst({
        where,
        select: { pricingType: true },
      });
      if (!job) return "changed";
      if (approving && job.pricingType === "HOURLY" && actualMinutes === null) {
        return "missing-time";
      }

      const { count } = await tx.job.updateMany({
        where,
        data: approving
          ? { actualMinutes, status: "APPROVED", approvedAt: now, approvedByName }
          : completing ? { actualMinutes, status: "COMPLETED", completedAt: now } : { actualMinutes },
      });
      if (count === 0) return "changed";

      const items = await tx.jobChecklistItem.findMany({
        where: { jobId: id },
        select: { id: true, completedAt: true },
      });

      if (items.length === 0) {
        await tx.jobChecklistItem.createMany({
          data: standardChecklist.map(({ label, position }) => ({
            jobId: id,
            label,
            position,
            completedAt: checked.has(standardChecklistKey(position)) ? now : null,
          })),
        });
      } else {
        for (const item of items) {
          const completed = checked.has(item.id);
          if (completed === Boolean(item.completedAt)) continue;
          await tx.jobChecklistItem.update({
            where: { id: item.id },
            data: { completedAt: completed ? now : null },
          });
        }
      }

      return "saved";
    });
  } catch (error) {
    console.error("Kunde inte spara arbetsorder", error);
    return { error: "Arbetsordern kunde inte sparas. Försök igen." };
  }

  if (result === "missing-time") {
    return { error: "Registrera faktisk arbetstid innan en arbetsorder med timpris godkänns." };
  }
  if (result === "changed") {
    return { error: "Arbetsordern har ändrats. Ladda om sidan innan du sparar igen." };
  }

  revalidatePath("/");
  revalidatePath(`/jobs/${id}`);
  revalidatePath("/my-jobs");
  revalidatePath(`/my-jobs/${id}`);
  return { message: approving ? "Kundens godkännande sparades."
    : completing ? "Flytten markerades som utförd. Tilldelad personal kan nu signera sin tid."
    : "Arbetsordern sparades." };
}
