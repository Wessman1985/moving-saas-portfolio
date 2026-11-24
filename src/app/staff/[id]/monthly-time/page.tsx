import Link from "next/link";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { Card } from "../../../../components/ui/card";
import { notFound } from "next/navigation";
import { requireViewer } from "../../../../lib/access";
import { formatBookingNumber } from "../../../../lib/booking-number";
import { formatDuration } from "../../../../lib/duration";
import { moveDateKey } from "../../../../lib/move-date";
import { getPrisma } from "../../../../lib/prisma";
import { isAdmin } from "../../../../lib/user-role";
import directory from "../../../directory.module.css";
import search from "../../../search.module.css";
import { staffReportJobs } from "../../monthly-time-data";
import { dailyOvertime, dailyReportingMinutes, roundDailyMinutes, staffMonth, summarizeStaffTime } from "../../time-summary";
import { addTimeActivity, reviseTimeActivity, updateDailyTime } from "./actions";
import { ActivityForm } from "./activity-form";
import { activityLabels, isActivityCategory } from "../../time-activities";
import { ApproveDay, DayForm, QuickDayAction } from "./day-form";
import { AcceptCorrection, CorrectionForm } from "./correction-form";
import styles from "./monthly.module.css";
import "../../../ui.css";

const labels = { unreported: "Orapporterad", reported: "Rapporterad", approved: "Godkänd", rejected: "Nekad" };
const dayFormat = new Intl.DateTimeFormat("sv-SE", {
  weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
});

export default async function MonthlyTimePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string | string[]; days?: string }>;
}) {
  const viewer = await requireViewer();
  const { id } = await params;
  const admin = viewer.role === "superadmin";
  if (!admin && viewer.id !== id) notFound();
  const { month: requestedMonth, days: dayFilter } = await searchParams;
  const showAllDays = dayFilter === "all";
  const { month, firstDay, nextMonth, range } = staffMonth(requestedMonth);
  const [person, jobs, corrections] = await Promise.all([
    getPrisma().user.findUnique({
      where: { id },
      select: {
        name: true,
        dailyTimeReports: {
          where: { day: { gte: firstDay, lt: nextMonth } },
          include: { activities: { orderBy: { id: "asc" } } },
        },
      },
    }),
    staffReportJobs(id, range),
    viewer.id === id ? getPrisma().dailyTimeReport.findMany({
      where: { userId: id, correctionReason: { not: null }, correctionAcceptedAt: null },
      orderBy: { day: "asc" }, select: { day: true },
    }) : [],
  ]);
  if (!person) notFound();

  const { days, entries, unallocatedMinutes } = summarizeStaffTime(jobs, month);
  const suggestedTime = new Map(days.map(day => [day.day, day.minutes]));
  const jobsByDay = new Map<string, typeof jobs>();
  let unallocatedDraftMinutes = 0;
  for (const { job, workDay, report } of entries) {
    if (workDay && (report?.isDraft || report?.signedAt)) {
      const dayJobs = jobsByDay.get(workDay) ?? [];
      dayJobs.push(job);
      jobsByDay.set(workDay, dayJobs);
    }
    if (!report?.isDraft || report.signedAt) continue;
    if (workDay) suggestedTime.set(workDay, (suggestedTime.get(workDay) ?? 0) + report.workedMinutes);
    else unallocatedDraftMinutes += report.workedMinutes;
  }
  const reports = new Map(person.dailyTimeReports.map(report => [report.day.toISOString().slice(0, 10), report]));
  const rows = [];
  for (const date = new Date(firstDay); date < nextMonth; date.setUTCDate(date.getUTCDate() + 1)) {
    const day = date.toISOString().slice(0, 10);
    const report = reports.get(day);
    const suggested = suggestedTime.get(day) ?? null;
    const needsResponse = report?.correctionReason && !report.correctionAcceptedAt;
    if (showAllDays || (report?.workedMinutes ?? suggested ?? 0) > 0 || needsResponse) {
      rows.push({ day, label: dayFormat.format(date), report, suggested });
    }
  }
  const submitted = person.dailyTimeReports.filter(report =>
    report.workedMinutes > 0 && !report.isDraft && (!report.correctionReason || report.correctionAcceptedAt),
  );
  const worked = submitted.reduce((sum, report) => sum + report.workedMinutes, 0);
  const rounded = submitted.reduce((sum, report) => sum + dailyReportingMinutes(report), 0);
  const overtime = submitted.reduce((sum, report) => sum + dailyOvertime(dailyReportingMinutes(report)), 0);
  const approved = submitted.filter(report => report.approvedAt).length;

  return (
    <main className={directory.page}>
      <Link href={isAdmin(viewer.role) ? "/staff" : "/my-jobs"}>{isAdmin(viewer.role) ? "← Personal" : "← Mina uppdrag"}</Link>
      <h1>Månadsrapport</h1>
      <p>{person.name}</p>
      {admin && <p><Link href={`/staff/${encodeURIComponent(id)}/monthly-time/pending`}>Granska rapporterade dagar</Link></p>}
      {corrections.length > 0 && (
        <div className={styles.rejected}>
          <strong>Ändringar som väntar på ditt svar</strong>
          <ul>{corrections.map(({ day }) => {
            const date = day.toISOString().slice(0, 10);
            return <li key={date}><Link href={`?month=${date.slice(0, 7)}#day-${date}`}>{date}</Link></li>;
          })}</ul>
        </div>
      )}
      <form className={search.jobSearch} method="get">
        <label htmlFor="daily-report-month">Månad</label>
        <input id="daily-report-month" name="month" type="month" key={month} defaultValue={month} required />
        <Button type="submit">Visa</Button>
      </form>
      <ActivityForm key={month} action={addTimeActivity.bind(null, id)}
        day={moveDateKey(new Date()).startsWith(month) ? moveDateKey(new Date()) : `${month}-01`} />
      <dl className={directory.timeTotals}>
        <div><dt>Rapporterad arbetstid</dt><dd>{formatDuration(worked)}</dd></div>
        <div><dt>Tid efter avrundning</dt><dd>{formatDuration(rounded)}</dd></div>
        <div><dt>Övertid</dt><dd>{formatDuration(overtime)}</dd></div>
        <div><dt>Godkända dagar</dt><dd>{approved} av {submitted.length} rapporterade</dd></div>
      </dl>
      <p>Dagens totala arbetstid efter rast avrundas uppåt till närmaste halvtimme. Övertid räknas på tiden över 8 timmar efter avrundning.</p>
      {unallocatedMinutes > 0 && <p>{formatDuration(unallocatedMinutes)} signerad tid saknar dagfördelning. Fyll i den på rätt dagar.</p>}
      {unallocatedDraftMinutes > 0 && <p>{formatDuration(unallocatedDraftMinutes)} hämtad tid behöver fördelas manuellt på rätt dagar.</p>}
      <p><Link href={`?month=${month}${showAllDays ? "" : "&days=all"}`}>
        {showAllDays ? "Visa bara dagar med tid" : "Visa alla dagar för att lägga till tid"}
      </Link></p>
      {rows.length === 0 && <p>Det finns ingen registrerad tid för månaden.</p>}
      {rows.length > 0 && <div className={styles.columns} aria-hidden="true">
        <span>Datum</span><span>Arbetad tid</span><span>Övertid</span><span>Status</span><span>Åtgärder</span>
      </div>}
      <ul className={styles.days} aria-label="Tid per dag">
        {rows.map(({ day, label, report, suggested }) => {
          const rejected = Boolean(report?.correctionReason && !report.correctionAcceptedAt);
          const status = rejected ? "rejected" : report?.approvedAt ? "approved" : report && !report.isDraft ? "reported" : "unreported";
          const revise = viewer.id === id && (status === "approved" || status === "reported" && !report?.correctionAcceptedAt);
          const time = report?.workedMinutes ?? suggested;
          const roundedTime = report ? dailyReportingMinutes(report) : time === null ? null : roundDailyMinutes(time);
          const quickReport = viewer.id === id && status === "unreported" && time !== null && time > 0;
          const quickApprove = admin && status === "reported" && (viewer.id !== id || !report?.revisionReason);
          const action = updateDailyTime.bind(null, id, day, report?.updatedAt.toISOString() ?? null);
          return (
            <li className="min-w-0" data-quick={quickReport || quickApprove} key={day} id={`day-${day}`}>
              <Card className={`${styles.reportCard} relative gap-0 p-0 wrap-anywhere`}>
                <details open={rejected || undefined}>
                  <summary className={styles.row}>
                    <time dateTime={day}>{label}</time>
                    <span><span className={styles.cellLabel}>Arbetad tid</span>
                      {time === null ? "Ingen tid" : `${report ? "" : "Förslag "}${formatDuration(time)}`}
                      {roundedTime !== null && roundedTime !== time && <small style={{ display: "block" }}>Avrundat {formatDuration(roundedTime)}</small>}
                    </span>
                    <span><span className={styles.cellLabel}>Övertid</span>{roundedTime === null ? "–" : formatDuration(dailyOvertime(roundedTime))}</span>
                    <span>
                      {(report?.workedMinutes !== 0 || rejected) && <>
                        <span className={styles.cellLabel}>Status</span>
                        <Badge className={styles.status} data-status={status}>{labels[status]}</Badge>
                      </>}
                    </span>
                    {(revise || status !== "approved" && !report?.correctionReason) && <span className={styles.edit} title="Ändra tid"><span aria-hidden="true">✎</span><span className={styles.srOnly}>Ändra tid</span></span>}
                  </summary>
                  <div className={styles.details}>
                    {report?.correctionReason && report.correctedMinutes !== null && (
                      <div className={rejected ? styles.rejected : undefined}>
                        <strong>{rejected ? `Föreslagen tid ${formatDuration(report.correctedMinutes)}`
                          : report.approvedAt ? "Ändringen är bekräftad" : "Ändringen är bekräftad och väntar på admin"}</strong>
                        <p className={styles.notes}>Orsak: {report.correctionReason}</p>
                        {rejected && viewer.id === id && <AcceptCorrection action={action} />}
                      </div>
                    )}
                    {!!report?.activities.length && (
                      <div>
                        <strong>Övrig arbetstid</strong>
                        <ul>
                          {report.activities.map(activity => <li key={activity.id}>
                            {isActivityCategory(activity.category) ? activityLabels[activity.category] : "Annat"} · {formatDuration(activity.workedMinutes)}
                            {activity.notes && <> · <span className={styles.notes}>{activity.notes}</span></>}
                            {viewer.id === id && (!report.correctionReason || report.approvedAt) && (
                              <ActivityForm key={report.updatedAt.toISOString()} day={day} existing={activity} requiresReason={!report.isDraft}
                                action={reviseTimeActivity.bind(null, id, day, activity.id, report.updatedAt.toISOString())} />
                            )}
                          </li>)}
                        </ul>
                      </div>
                    )}
                    {report && suggested !== null && suggested !== time && (
                      <p>Tid från uppdrag {formatDuration(suggested)}. Dagens sparade tid visas ovan.</p>
                    )}
                    {report?.revisionReason && <p className={styles.notes}><strong>Orsak till senaste ändring:</strong> {report.revisionReason}</p>}
                    {status === "approved" && !revise && <p className={styles.notes}>{report?.notes || "Ingen anteckning."}</p>}
                    {(revise || status === "unreported" || status === "reported" && !report?.correctionReason || status === "approved" && admin) && (
                      <DayForm action={action} total={time} notes={report?.notes ?? ""} status={status} admin={admin} revise={revise} />
                    )}
                    {admin && status === "reported" && (viewer.id !== id || !report?.revisionReason) && <ApproveDay action={action} />}
                    {admin && viewer.id !== id && report && (status === "reported" || status === "rejected") && (
                      <CorrectionForm key={report.updatedAt.toISOString()} action={action}
                        minutes={report.correctedMinutes ?? report.workedMinutes} reason={rejected ? report.correctionReason ?? "" : ""} />
                    )}
                  </div>
                </details>
                {(quickReport || quickApprove) && <QuickDayAction action={action}
                  minutes={quickReport ? time : undefined} notes={report?.notes ?? ""}
                  label={quickReport ? `Rapportera ${label}` : `Godkänn ${label}`} />}
                {jobsByDay.has(day) && (
                  <div className={styles.jobLinks}>
                    <span>Uppdrag</span>
                    {jobsByDay.get(day)?.map(job => (
                      <Link key={job.id} href={`${admin ? "/jobs" : "/my-jobs"}/${job.id}`}
                        aria-label={`${formatBookingNumber(job.bookingNumber)} · ${job.title}`}>
                        {formatBookingNumber(job.bookingNumber)}
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
