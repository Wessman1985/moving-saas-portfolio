import Link from "next/link";
import { Badge } from "../../../../../components/ui/badge";
import { Card } from "../../../../../components/ui/card";
import { notFound } from "next/navigation";
import { requireSuperadmin } from "../../../../../lib/access";
import { formatDuration } from "../../../../../lib/duration";
import { getPrisma } from "../../../../../lib/prisma";
import directory from "../../../../directory.module.css";
import { dailyOvertime, dailyReportingMinutes, staffMonth } from "../../../time-summary";
import { activityLabels, isActivityCategory } from "../../../time-activities";
import { updateDailyTime } from "../actions";
import { ApproveDay } from "../day-form";
import { CorrectionForm } from "../correction-form";
import styles from "../monthly.module.css";

const dayFormat = new Intl.DateTimeFormat("sv-SE", { dateStyle: "full", timeZone: "UTC" });

export default async function PendingTimePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const viewer = await requireSuperadmin();
  const { id } = await params;
  const requestedMonth = (await searchParams).month;
  const period = requestedMonth ? staffMonth(requestedMonth) : null;
  const person = await getPrisma().user.findUnique({
    where: { id },
    select: {
      name: true,
      dailyTimeReports: {
        where: {
          approvedAt: null, isDraft: false,
          day: period ? { gte: period.firstDay, lt: period.nextMonth } : undefined,
        }, orderBy: { day: "asc" },
        include: { activities: { orderBy: { id: "asc" } } },
      },
    },
  });
  if (!person) notFound();

  return (
    <main className={directory.page}>
      <Link href={period ? `/staff/payroll?month=${period.month}` : "/staff"}>{period ? "← Månadsunderlag för lön" : "← Personal"}</Link>
      <h1>Tid att godkänna</h1>
      <p>{person.name}</p>
      <p><Link href={`/staff/${encodeURIComponent(id)}/monthly-time${period ? `?month=${period.month}` : ""}`}>Visa månadsrapport</Link></p>
      {person.dailyTimeReports.length ? (
        <ul className="m-0 grid grid-cols-1 list-none gap-3 p-0">
          {person.dailyTimeReports.map(report => {
            const day = report.day.toISOString().slice(0, 10);
            const action = updateDailyTime.bind(null, id, day, report.updatedAt.toISOString());
            const rejected = report.correctionReason && !report.correctionAcceptedAt;
            const rounded = dailyReportingMinutes(report);
            return (
              <li className="min-w-0" key={day}>
                <Card className="gap-3 wrap-anywhere">
                  <strong><time dateTime={day}>{dayFormat.format(report.day)}</time></strong>
                  <Badge className={`${styles.status} self-start`} data-status={rejected ? "rejected" : "reported"}>
                    {rejected ? "Nekad" : "Rapporterad"}
                  </Badge>
                  <div>Arbetad tid {formatDuration(report.workedMinutes)} · Avrundad tid {formatDuration(rounded)} · Övertid {formatDuration(dailyOvertime(rounded))}</div>
                  {report.notes && <div className={styles.notes}>{report.notes}</div>}
                  {report.revisionReason && <div className={styles.notes}><strong>Orsak till ändring:</strong> {report.revisionReason}</div>}
                  {report.activities.length > 0 && <ul className={styles.activityList}>
                    {report.activities.map(activity => <li key={activity.id}>
                      {isActivityCategory(activity.category) ? activityLabels[activity.category] : "Annat"} · {formatDuration(activity.workedMinutes)}
                      {activity.notes && <> · <span className={styles.notes}>{activity.notes}</span></>}
                    </li>)}
                  </ul>}
                  {rejected && report.correctedMinutes !== null && (
                    <div className={styles.rejected}>
                      <strong>Nekad · Väntar på medarbetaren</strong>
                      <div>Föreslagen tid {formatDuration(report.correctedMinutes)}</div>
                      <div className={styles.notes}>Orsak: {report.correctionReason}</div>
                    </div>
                  )}
                  {report.correctionAcceptedAt && <div>Ändringen är bekräftad av medarbetaren.</div>}
                  {!rejected && (viewer.id !== id || !report.revisionReason) && <div className={styles.approval}><ApproveDay action={action} /></div>}
                  {viewer.id !== id && <div className={styles.approval}>
                    <CorrectionForm key={report.updatedAt.toISOString()} action={action}
                      minutes={report.correctedMinutes ?? report.workedMinutes} reason={rejected ? report.correctionReason ?? "" : ""} />
                  </div>}
                </Card>
              </li>
            );
          })}
        </ul>
      ) : <p>Inga dagar väntar på godkännande.</p>}
    </main>
  );
}
