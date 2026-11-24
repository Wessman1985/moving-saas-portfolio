import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperadmin } from "../../../lib/access";
import { formatBookingNumber } from "../../../lib/booking-number";
import { formatDuration } from "../../../lib/duration";
import { moveDateFormat, parseMoveDate } from "../../../lib/move-date";
import { getPrisma } from "../../../lib/prisma";
import styles from "../../directory.module.css";
import searchStyles from "../../search.module.css";
import { staffMonth, summarizeStaffTime } from "../time-summary";
import { staffReportJobs } from "../monthly-time-data";

function dayLabel(day: string) {
  const date = parseMoveDate(day);
  return date ? moveDateFormat.format(date) : day;
}

export default async function StaffTimePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string | string[] }>;
}) {
  await requireSuperadmin();
  const { id } = await params;
  const { month: queryMonth } = await searchParams;
  const { month, range } = staffMonth(queryMonth);
  const [staff, jobs] = await Promise.all([getPrisma().user.findUnique({
    where: { id, role: "staff" },
    select: { name: true },
  }), staffReportJobs(id, range)]);
  if (!staff) notFound();
  const summary = summarizeStaffTime(jobs, month);

  return (
    <main className={styles.page}>
      <Link href="/staff">← Personal</Link>
      <h1>{staff.name}</h1>
      <p><Link href={`/staff/${encodeURIComponent(id)}/monthly-time?month=${month}`}>Visa månadsrapport</Link></p>
      <form action={`/staff/${encodeURIComponent(id)}`} method="get" className={searchStyles.row}>
        <label htmlFor="report-month">Månad</label>
        <input id="report-month" name="month" type="month" defaultValue={month} required />
        <button type="submit">Visa</button>
      </form>
      <section aria-labelledby="summary">
        <h2 id="summary">Sammanfattning</h2>
        <dl className={styles.timeTotals}>
          <div><dt>Signerad arbetstid</dt><dd>{formatDuration(summary.signedMinutes)}</dd></div>
          <div><dt>Beräknad övertid</dt><dd>{formatDuration(summary.overtimeMinutes)}</dd></div>
          <div><dt>Väntar på signering</dt><dd>{summary.pending}</dd></div>
        </dl>
        <p>Övertid räknas på signerad tid över 8 timmar per person och dag.</p>
        {summary.unallocatedMinutes > 0 && (
          <p>{formatDuration(summary.unallocatedMinutes)} saknar fördelning per dag. Tiden ingår i totalen för månaden då uppdraget markerades som utfört. Övertid för den tiden behöver granskas separat.</p>
        )}
      </section>

      {summary.days.length > 0 && (
        <section aria-labelledby="daily-time">
          <h2 id="daily-time">Signerad tid per dag</h2>
          <ul className={styles.list}>
            {summary.days.map(({ day, minutes, overtimeMinutes }) => (
              <li key={day}>
                <time dateTime={day}>{dayLabel(day)}</time> · {formatDuration(minutes)}
                {overtimeMinutes > 0 && <strong className={styles.review}>Övertid {formatDuration(overtimeMinutes)}</strong>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="time-reports">
        <h2 id="time-reports">Tidrapporter</h2>
        {summary.entries.length ? (
          <ul className={styles.list}>
            {summary.entries.map(({ job, reportDay, workDay, report }) => (
              <li key={job.id}>
                <Link href={`/jobs/${job.id}`}>{formatBookingNumber(job.bookingNumber)} · {job.title}</Link>
                <div>{workDay ? dayLabel(workDay) : `Markerad utförd ${dayLabel(reportDay)} · Tid ej fördelad per dag`}</div>
                <div>{report?.signedAt ? `${formatDuration(report.workedMinutes)} · Signerad`
                  : report?.isDraft ? "Hämtad till månadsrapporten" : report ? "Öppnad för ny signering" : "Väntar på signering"}</div>
              </li>
            ))}
          </ul>
        ) : <p>Det finns inga tidrapporter eller utförda uppdrag att rapportera för den här månaden.</p>}
      </section>
    </main>
  );
}
