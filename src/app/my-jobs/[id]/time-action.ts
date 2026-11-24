"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "../../../generated/prisma/client";
import { requireViewer } from "../../../lib/access";
import { hasStaffAccess } from "../../../lib/user-role";
import { maxActualMinutes } from "../../../lib/duration";
import { readValidatedDuration } from "../../../lib/duration-validation";
import { getPrisma } from "../../../lib/prisma";
import { moveDateKey } from "../../../lib/move-date";
import { jobIdPattern } from "../../jobs/status";
import { jobWorkDay } from "../../staff/time-summary";

type TimeState = { error?: string; message?: string };

export async function signTime(id: string, _state: TimeState, form: FormData): Promise<TimeState> {
  const viewer = await requireViewer();
  if (!hasStaffAccess(viewer) || !jobIdPattern.test(id)) return { error: "Du kan bara signera din egen tid." };

  const useJobTime = form.get("intent") === "use-job-time";
  const manualMinutes = readValidatedDuration(form, "actualHours", "actualMinutes", maxActualMinutes);
  if (!useJobTime && manualMinutes == null) return { error: "Ange arbetad tid i hela timmar och 0–59 minuter." };
  const breakTime = readValidatedDuration(form, "breakHours", "breakMinutes", maxActualMinutes);
  if (breakTime === undefined) return { error: "Ange rasten i hela timmar och 0–59 minuter." };
  const breakMinutes = breakTime ?? 0;

  const key = { jobId: id, userId: viewer.id };
  const signedAt = useJobTime ? null : new Date();
  const alreadySigned = "Tiden är redan signerad. Be arbetsledaren öppna rapporten om den behöver rättas.";

  let reportPath: string | undefined;
  try {
    const error = await getPrisma().$transaction(async (tx) => {
      const job = await tx.job.findUnique({
        where: {
          id,
          assignedStaff: { some: { id: viewer.id } },
          completedAt: { not: null },
          status: { in: ["COMPLETED", "APPROVED", "INVOICE_READY"] },
        },
        select: { actualMinutes: true, scheduledAt: true, unloadingAt: true, completedAt: true },
      });
      if (!job) return "Du kan signera tid när ett uppdrag som du är tilldelad har markerats som utfört.";
      const grossMinutes = useJobTime ? job.actualMinutes : manualMinutes;
      if (grossMinutes == null) return "Uppdraget saknar registrerad arbetstid. Ange din tid manuellt.";
      if (breakMinutes > grossMinutes) return "Rasten kan inte vara längre än den angivna tiden.";
      const workedMinutes = grossMinutes - breakMinutes;

      const existing = await tx.jobTimeReport.findUnique({
        where: { jobId_userId: key },
        select: { signedAt: true, isDraft: true },
      });
      if (existing?.signedAt) return alreadySigned;

      if (useJobTime && job.completedAt) {
        const day = jobWorkDay(job);
        const month = (day ?? moveDateKey(job.completedAt)).slice(0, 7);
        reportPath = `/staff/${encodeURIComponent(viewer.id)}/monthly-time?month=${month}`
          + (day ? `#day-${day}` : "&days=all");
        if (day) {
          const dayKey = { userId: viewer.id, day: new Date(`${day}T00:00:00Z`) };
          const daily = await tx.dailyTimeReport.findUnique({ where: { userId_day: dayKey } });
          if (daily?.correctionReason && !daily.correctionAcceptedAt) return "Bekräfta den föreslagna ändringen i tidrapporten först.";
          if (!daily || !existing?.isDraft) {
            const total = (daily?.workedMinutes ?? 0) + workedMinutes;
            if (total > 1440) return "Tiden skulle överstiga 24 timmar. Ange dagens tid manuellt i tidrapporten.";
            if (daily) {
              await tx.dailyTimeReport.update({
                where: { userId_day: dayKey },
                data: {
                  workedMinutes: total, isDraft: true, approvedAt: null, approvedRoundedMinutes: null,
                  correctionReason: null, correctedMinutes: null, correctionAcceptedAt: null,
                },
              });
            } else {
              await tx.dailyTimeReport.create({ data: { ...dayKey, workedMinutes: total, isDraft: true } });
            }
          }
        }
        if (existing?.isDraft) return null;
      }
      const data = { workedMinutes, breakMinutes, signedAt, isDraft: useJobTime };
      if (existing) {
        await tx.jobTimeReport.update({
          where: { jobId_userId: key, signedAt: null },
          data,
        });
        return null;
      }
      await tx.jobTimeReport.create({ data: { ...key, ...data } });
      return null;
    }, { isolationLevel: "Serializable" });
    if (error) return { error };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return { error: alreadySigned };
      if (error.code === "P2002" || error.code === "P2034") {
        return { error: "Tidrapporten ändrades samtidigt. Försök igen." };
      }
    }
    console.error("Kunde inte signera arbetstid", error);
    return { error: "Tiden kunde inte signeras. Försök igen." };
  }

  revalidatePath(`/my-jobs/${id}`);
  revalidatePath("/my-jobs");
  revalidatePath(`/jobs/${id}`);
  revalidatePath(`/staff/${encodeURIComponent(viewer.id)}`);
  revalidatePath(`/staff/${encodeURIComponent(viewer.id)}/monthly-time`);
  revalidatePath(`/staff/${encodeURIComponent(viewer.id)}/monthly-time/pending`);
  revalidatePath("/staff");
  revalidatePath("/staff/payroll");
  if (reportPath) redirect(reportPath);
  return { message: "Din arbetstid är signerad." };
}
