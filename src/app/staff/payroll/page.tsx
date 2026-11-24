import Link from "next/link";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { requireSuperadmin } from "../../../lib/access";
import { formatDuration } from "../../../lib/duration";
import { getPrisma } from "../../../lib/prisma";
import styles from "../../directory.module.css";
import search from "../../search.module.css";
import { dailyOvertime, dailyReportingMinutes, staffMonth } from "../time-summary";
import "../../ui.css";

export default async function PayrollPage({ searchParams }: {
  searchParams: Promise<{ month?: string | string[] }>;
}) {
  await requireSuperadmin();
  const { month, firstDay, nextMonth } = staffMonth((await searchParams).month);
  const inMonth = { day: { gte: firstDay, lt: nextMonth } };
  const people = await getPrisma().user.findMany({
    where: { OR: [{ role: "staff", archivedAt: null }, { dailyTimeReports: { some: inMonth } }] },
    orderBy: { name: "asc" },
    select: {
      id: true, name: true, archivedAt: true,
      dailyTimeReports: {
        where: inMonth,
        select: { workedMinutes: true, approvedAt: true, approvedRoundedMinutes: true, isDraft: true, correctionReason: true, correctionAcceptedAt: true },
      },
    },
  });
  const totals = people.map(person => {
    const approved = person.dailyTimeReports.filter(day => day.approvedAt);
    return {
      ...person,
      minutes: approved.reduce((total, day) => total + day.workedMinutes, 0),
      rounded: approved.reduce((total, day) => total + dailyReportingMinutes(day), 0),
      overtime: approved.reduce((total, day) => total + dailyOvertime(dailyReportingMinutes(day)), 0),
      pending: person.dailyTimeReports.filter(day => !day.approvedAt && !day.isDraft
        && (!day.correctionReason || day.correctionAcceptedAt)).length,
      rejected: person.dailyTimeReports.filter(day => day.correctionReason && !day.correctionAcceptedAt).length,
      drafts: person.dailyTimeReports.filter(day => day.isDraft && day.workedMinutes > 0).length,
    };
  });

  return (
    <main className={styles.page}>
      <Link href="/staff">← Personal</Link>
      <h1 className="wrap-anywhere">Månadsunderlag för lön</h1>
      <form className={search.jobSearch} method="get">
        <label htmlFor="payroll-month">Månad</label>
        <input id="payroll-month" name="month" type="month" key={month} defaultValue={month} required />
        <Button type="submit">Visa</Button>
      </form>
      <p>Arbetstid och övertid i underlaget baseras på godkända dagar.</p>
      {totals.length === 0 ? <p>Det finns inga medarbetare att visa.</p> : (
        <ul className="m-0 grid grid-cols-1 list-none gap-3 p-0">
          {totals.map(person => (
            <li key={person.id} className="min-w-0">
              <Card className="items-start gap-3 wrap-anywhere">
                <strong><Link href={`/staff/${encodeURIComponent(person.id)}/monthly-time?month=${month}`}>{person.name}</Link></strong>
                {person.archivedAt && <Badge className="border border-solid border-border">Arkiverad</Badge>}
                <dl className="m-0 grid w-full gap-2 sm:grid-cols-3">
                  <div><dt>Faktisk godkänd tid</dt><dd className="m-0 font-semibold">{formatDuration(person.minutes)}</dd></div>
                  <div><dt>Tid efter avrundning</dt><dd className="m-0 font-semibold">{formatDuration(person.rounded)}</dd></div>
                  <div><dt>Övertid</dt><dd className="m-0 font-semibold">{formatDuration(person.overtime)}</dd></div>
                </dl>
                {person.pending > 0 && (
                  <Link className={styles.reviewLink} href={`/staff/${encodeURIComponent(person.id)}/monthly-time/pending?month=${month}`}>
                    {person.pending} {person.pending === 1 ? "dag väntar" : "dagar väntar"} på godkännande
                  </Link>
                )}
                {person.rejected > 0 && <div>{person.rejected} väntar på medarbetarens svar</div>}
                {person.drafts > 0 && <div>{person.drafts} orapporterade dagar</div>}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
