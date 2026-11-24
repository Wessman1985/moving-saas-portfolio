"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireViewer } from "../../../../lib/access";
import { readValidatedDuration } from "../../../../lib/duration-validation";
import { parseMoveDate } from "../../../../lib/move-date";
import { getPrisma } from "../../../../lib/prisma";
import { staffReportJobs } from "../../monthly-time-data";
import { roundDailyMinutes, staffMonth, summarizeStaffTime } from "../../time-summary";
import { isActivityCategory } from "../../time-activities";

function revalidateTimeReport(userId: string) {
  const path = `/staff/${encodeURIComponent(userId)}/monthly-time`;
  revalidatePath(path);
  revalidatePath(`${path}/pending`);
  revalidatePath("/staff");
  revalidatePath("/staff/payroll");
  return path;
}

export async function reviseTimeActivity(
  userId: string, day: string, activityId: number, version: string,
  _state: { error?: string; message?: string }, form: FormData,
) {
  const viewer = await requireViewer();
  if (viewer.id !== userId) return { error: "Du kan bara ändra din egen övriga arbetstid." };
  if (!parseMoveDate(day)) return { error: "Ogiltigt datum." };
  const removing = form.get("intent") === "remove";
  if (!removing && form.get("intent") !== "save") return { error: "Välj en åtgärd." };
  const category = form.get("category");
  const minutes = readValidatedDuration(form, "hours", "minutes", 1440);
  const notes = String(form.get("notes") ?? "").trim();
  const reason = String(form.get("reason") ?? "").trim();
  if (reason.length > 2000 || (!removing && (!minutes || !isActivityCategory(category) || notes.length > 2000))) {
    return { error: "Kontrollera aktivitet, tid och textfält." };
  }
  const key = { userId, day: new Date(`${day}T00:00:00Z`) };
  try {
    const error = await getPrisma().$transaction(async tx => {
      const report = await tx.dailyTimeReport.findUnique({ where: { userId_day: key } });
      if (!report || report.updatedAt.toISOString() !== version) return "Rapporten har ändrats. Ladda om sidan.";
      if (report.correctionReason && !report.approvedAt) return "Dagen behöver hanteras i det pågående granskningsflödet först.";
      if (!report.isDraft && !reason) return "Ange en orsak till ändringen.";
      const activity = await tx.dailyTimeActivity.findUnique({ where: { id: activityId, ...key } });
      if (!activity) return "Aktiviteten finns inte längre.";
      const newMinutes = removing ? 0 : (minutes ?? 0);
      const workedMinutes = report.workedMinutes - activity.workedMinutes + newMinutes;
      if (workedMinutes > 1440) return "Dagens totala arbetstid kan inte överstiga 24 timmar.";
      if (removing) {
        await tx.dailyTimeActivity.delete({ where: { id: activityId } });
      } else {
        if (activity.category === category && activity.workedMinutes === newMinutes && activity.notes === notes) {
          return "Ändra aktiviteten, tiden eller anteckningen först.";
        }
        await tx.dailyTimeActivity.update({
          where: { id: activityId }, data: { category: String(category), workedMinutes: newMinutes, notes },
        });
      }
      await tx.dailyTimeReport.update({
        where: { userId_day: key },
        data: {
          workedMinutes, approvedAt: null, approvedRoundedMinutes: null,
          revisionReason: report.isDraft ? report.revisionReason : reason,
          correctionReason: null, correctedMinutes: null, correctionAcceptedAt: null,
        },
      });
      return null;
    }, { isolationLevel: "Serializable" });
    if (error) return { error };
  } catch {
    return { error: "Ändringen kunde inte sparas. Ladda om sidan och försök igen." };
  }
  revalidateTimeReport(userId);
  return { message: removing ? "Aktiviteten togs bort." : "Aktiviteten uppdaterades." };
}

export async function addTimeActivity(userId: string, _state: { error?: string }, form: FormData) {
  const viewer = await requireViewer();
  if (viewer.role !== "superadmin" && viewer.id !== userId) return { error: "Du kan bara lägga till din egen tid." };
  const day = String(form.get("day") ?? "");
  const category = form.get("category");
  const notes = String(form.get("notes") ?? "").trim();
  const minutes = readValidatedDuration(form, "hours", "minutes", 1440);
  if (!parseMoveDate(day) || !isActivityCategory(category) || !minutes || notes.length > 2000) {
    return { error: "Ange datum, aktivitet och arbetad tid. Anteckningen får vara högst 2 000 tecken." };
  }
  const month = day.slice(0, 7);
  const key = { userId, day: new Date(`${day}T00:00:00Z`) };
  try {
    const error = await getPrisma().$transaction(async tx => {
      const current = await tx.dailyTimeReport.findUnique({ where: { userId_day: key } });
      if (current?.correctionReason && !current.correctionAcceptedAt) return "Bekräfta den föreslagna ändringen innan du lägger till mer tid.";
      let baseMinutes = current?.workedMinutes ?? 0;
      if (!current) {
        const jobs = await staffReportJobs(userId, staffMonth(month).range, tx);
        const { entries } = summarizeStaffTime(jobs, month);
        for (const { workDay, report } of entries) {
          if (workDay === day && (report?.signedAt || report?.isDraft)) baseMinutes += report.workedMinutes;
        }
      }
      if (baseMinutes + minutes > 1440) return "Dagens totala arbetstid kan inte överstiga 24 timmar.";
      const data = {
        workedMinutes: baseMinutes + minutes, isDraft: true, approvedAt: null, approvedRoundedMinutes: null,
        correctionReason: null, correctedMinutes: null, correctionAcceptedAt: null,
        activities: { create: { category, workedMinutes: minutes, notes } },
      };
      await tx.dailyTimeReport.upsert({ where: { userId_day: key }, create: { ...key, ...data }, update: data });
      return null;
    }, { isolationLevel: "Serializable" });
    if (error) return { error };
  } catch {
    return { error: "Aktiviteten kunde inte sparas. Försök igen." };
  }
  const path = revalidateTimeReport(userId);
  redirect(`${path}?month=${month}#day-${day}`);
}

export async function updateDailyTime(
  userId: string, day: string, version: string | null,
  _state: { error?: string; message?: string }, form: FormData,
) {
  const viewer = await requireViewer();
  const action = form.get("intent");
  const admin = viewer.role === "superadmin";
  const ownReport = viewer.id === userId;
  if ((!admin && !ownReport)
    || (action !== "report" && action !== "save-draft"
      && !(admin && (action === "approve" || action === "reopen" || action === "reject" && !ownReport))
      && !(ownReport && (action === "accept-correction" || action === "revise")))) {
    return { error: "Du har inte behörighet för den här ändringen." };
  }
  if (!parseMoveDate(day)) return { error: "Ogiltigt datum." };
  const key = { userId, day: new Date(`${day}T00:00:00Z`) };
  const notes = String(form.get("notes") ?? "").trim();
  const reason = String(form.get("reason") ?? "").trim();
  const minutes = readValidatedDuration(form, "hours", "minutes", 1440);
  if ((action === "report" || action === "save-draft") && (minutes == null || notes.length > 2000)) {
    return { error: "Ange arbetad tid mellan 0 och 24 timmar och en anteckning på högst 2 000 tecken." };
  }
  if (action === "reject" && (minutes == null || !reason || reason.length > 2000)) {
    return { error: "Ange den föreslagna tiden och en orsak på högst 2 000 tecken." };
  }
  if (action === "revise" && (minutes == null || !reason || reason.length > 2000 || notes.length > 2000)) {
    return { error: "Ange arbetad tid och en orsak till ändringen. Varje textfält får vara högst 2 000 tecken." };
  }

  try {
    const error = await getPrisma().$transaction(async tx => {
      const current = await tx.dailyTimeReport.findUnique({ where: { userId_day: key } });
      if ((current?.updatedAt.toISOString() ?? null) !== version) return "Rapporten har ändrats. Ladda om sidan.";
      const rejected = Boolean(current?.correctionReason && !current.correctionAcceptedAt);
      if (action === "accept-correction" && rejected && current?.correctedMinutes != null) {
        await tx.dailyTimeReport.update({
          where: { userId_day: key },
          data: { workedMinutes: current.correctedMinutes, correctionAcceptedAt: new Date() },
        });
        return null;
      }
      if (action === "reject" && current && !current.isDraft && !current.approvedAt && minutes != null) {
        const otherTime = await tx.dailyTimeActivity.aggregate({ where: key, _sum: { workedMinutes: true } });
        if (minutes < (otherTime._sum.workedMinutes ?? 0)) return "Den föreslagna totalen måste täcka den övriga arbetstiden.";
        await tx.dailyTimeReport.update({
          where: { userId_day: key },
          data: { correctionReason: reason, correctedMinutes: minutes, correctionAcceptedAt: null },
        });
        return null;
      }
      if (rejected) return "Medarbetaren måste bekräfta ändringen först.";
      if (action === "revise" && current && !current.isDraft && minutes != null) {
        if (current.correctionAcceptedAt && !current.approvedAt) return "Den bekräftade tiden väntar på administratörens godkännande.";
        const otherTime = await tx.dailyTimeActivity.aggregate({ where: key, _sum: { workedMinutes: true } });
        if (minutes < (otherTime._sum.workedMinutes ?? 0)) return "Dagens total måste täcka den övriga arbetstiden.";
        if (minutes === current.workedMinutes && notes === current.notes) return "Ändra arbetstiden eller övrig information först.";
        await tx.dailyTimeReport.update({
          where: { userId_day: key },
          data: {
            workedMinutes: minutes, notes, revisionReason: reason, approvedAt: null, approvedRoundedMinutes: null,
            correctionReason: null, correctedMinutes: null, correctionAcceptedAt: null,
          },
        });
        return null;
      }
      if (action === "report" && ownReport && current && !current.isDraft) return "Ange en orsak till ändringen och skicka in dagen på nytt.";
      if ((action === "report" || action === "save-draft") && minutes != null && !current?.approvedAt) {
        if (current?.correctionAcceptedAt) return "Den bekräftade tiden väntar på administratörens godkännande.";
        if (action === "save-draft" && current && !current.isDraft) return "Dagen är redan rapporterad.";
        if (current) {
          const otherTime = await tx.dailyTimeActivity.aggregate({ where: key, _sum: { workedMinutes: true } });
          if (minutes < (otherTime._sum.workedMinutes ?? 0)) return "Dagens total måste täcka den övriga arbetstiden.";
        }
        const data = { workedMinutes: minutes, notes, isDraft: action === "save-draft" };
        if (current) await tx.dailyTimeReport.update({ where: { userId_day: key }, data });
        else await tx.dailyTimeReport.create({ data: { ...key, ...data } });
      } else if (current && !current.isDraft && (action === "approve" && !current.approvedAt || action === "reopen" && current.approvedAt)) {
        if (action === "approve" && ownReport && current.revisionReason) return "En annan administratör måste godkänna ändringen.";
        await tx.dailyTimeReport.update({
          where: { userId_day: key }, data: action === "approve"
            ? { approvedAt: new Date(), approvedRoundedMinutes: roundDailyMinutes(current.workedMinutes) }
            : { approvedAt: null, approvedRoundedMinutes: null },
        });
      } else {
        return "Åtgärden är inte tillgänglig för den här statusen.";
      }
      return null;
    }, { isolationLevel: "Serializable" });
    if (error) return { error };
  } catch {
    return { error: "Ändringen kunde inte sparas. Ladda om sidan och försök igen." };
  }
  revalidateTimeReport(userId);
  if (action === "reject") return { message: "Tiden nekades och ändringen väntar på medarbetarens svar." };
  if (action === "revise") return { message: "Ändringen skickades till chefen för godkännande." };
  if (action === "accept-correction") return { message: "Ändringen bekräftades och väntar på admin." };
  if (action === "save-draft") return { message: "Tiden sparades som orapporterad." };
  return { message: action === "approve" ? "Dagen godkändes." : action === "reopen" ? "Dagen öppnades igen." : "Dagen rapporterades." };
}
