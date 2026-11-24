import { moveDateKey } from "../../lib/move-date";
import { roundUpToHalfHour } from "../../lib/duration";

const regularDailyMinutes = 8 * 60;
const dayMs = 24 * 60 * 60 * 1000;

export function dailyOvertime(minutes: number) {
  return Math.max(0, minutes - regularDailyMinutes);
}

export const roundDailyMinutes = roundUpToHalfHour;

export function dailyReportingMinutes(report: {
  workedMinutes: number; approvedAt: Date | null; approvedRoundedMinutes: number | null;
}) {
  return report.approvedAt
    ? report.approvedRoundedMinutes ?? report.workedMinutes
    : roundDailyMinutes(report.workedMinutes);
}

export function jobWorkDay(job: { scheduledAt: Date | null; unloadingAt: Date | null }) {
  const loading = job.scheduledAt && moveDateKey(job.scheduledAt);
  const unloading = job.unloadingAt && moveDateKey(job.unloadingAt);
  return loading && unloading && loading !== unloading ? null : (loading ?? unloading);
}

export function staffMonth(value: string | string[] | undefined, now = new Date()) {
  const month = typeof value === "string" && /^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/.test(value)
    ? value
    : moveDateKey(now).slice(0, 7);
  const first = new Date(`${month}-01T12:00:00Z`);
  const next = new Date(first);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return {
    month,
    firstDay: new Date(`${month}-01T00:00:00Z`),
    nextMonth: new Date(next.getTime() - 12 * 60 * 60 * 1000),
    range: { gte: new Date(first.getTime() - dayMs), lt: new Date(next.getTime() + dayMs) },
  };
}

type ReportJob = {
  id: string;
  bookingNumber: number;
  title: string;
  completedAt: Date | null;
  scheduledAt: Date | null;
  unloadingAt: Date | null;
  timeReports: { signedAt: Date | null; workedMinutes: number; isDraft: boolean }[];
};

export function summarizeStaffTime(jobs: ReportJob[], month: string) {
  const entries = [];
  const days = new Map<string, number>();
  let signedMinutes = 0;
  let unallocatedMinutes = 0;
  let pending = 0;

  for (const job of jobs) {
    if (!job.completedAt) continue;
    const workDay = jobWorkDay(job);
    const reportDay = workDay ?? moveDateKey(job.completedAt);
    if (reportDay.slice(0, 7) !== month) continue;

    const report = job.timeReports[0];
    entries.push({ job, reportDay, workDay, report });
    if (!report?.signedAt) {
      pending++;
      continue;
    }
    signedMinutes += report.workedMinutes;
    if (workDay) days.set(workDay, (days.get(workDay) ?? 0) + report.workedMinutes);
    else unallocatedMinutes += report.workedMinutes;
  }

  const dailyTotals = Array.from(days, ([day, minutes]) => ({
    day,
    minutes,
    overtimeMinutes: dailyOvertime(minutes),
  })).sort((a, b) => b.day.localeCompare(a.day));

  return {
    entries: entries.sort((a, b) => b.reportDay.localeCompare(a.reportDay) || b.job.bookingNumber - a.job.bookingNumber),
    days: dailyTotals,
    overtimeMinutes: dailyTotals.reduce((total, day) => total + day.overtimeMinutes, 0),
    signedMinutes,
    unallocatedMinutes,
    pending,
  };
}
