import { requireAdmin } from "../../../lib/access";
import Link from "next/link";
import { Button } from "../../../components/ui/button";
import type { JobStatus } from "../../../generated/prisma/enums";
import { parseBookingNumber } from "../../../lib/booking-number";
import { moveDateFormat, moveDateKey, parseMoveDate } from "../../../lib/move-date";
import { activityOn, getJobs, JobList, type Job, type ListedJob } from "../job-list";
import { jobStatusLabels } from "../status";
import styles from "../../overview.module.css";
import searchStyles from "../../search.module.css";

export const dynamic = "force-dynamic";
const searchPath = "/jobs/search";

function DateResults({ jobs, date }: { jobs: Job[]; date: Date }) {
  const day = moveDateKey(date);
  const booked: ListedJob[] = [];
  const quotes: ListedJob[] = [];

  for (const job of jobs) {
    const activity = activityOn(job, day, true);
    if (activity) (job.status === "QUOTE" ? quotes : booked).push({ job, activity });
  }

  return (
    <section aria-labelledby="date-results">
      <h2 id="date-results">Planering för {moveDateFormat.format(date)}</h2>
      <h3>Bokade uppdrag</h3>
      {booked.length ? <JobList jobs={booked} /> : <p>Inga bokade uppdrag det datumet.</p>}
      <h3>Öppna offerter</h3>
      {quotes.length ? <JobList jobs={quotes} /> : <p>Inga öppna offerter det datumet.</p>}
    </section>
  );
}

export default async function JobSearchPage({ searchParams }: {
  searchParams: Promise<{ status?: string | string[]; date?: string | string[]; booking?: string | string[] }>;
}) {
  await requireAdmin();
  const { status, date, booking } = await searchParams;
  const bookingSearch = booking !== undefined;
  const bookingNumber = parseBookingNumber(booking);
  const selectedDate = !bookingSearch && typeof date === "string" ? parseMoveDate(date) : null;
  const invalidDate = !bookingSearch && date !== undefined && !selectedDate;
  const statusSearch = !bookingSearch && date === undefined && status !== undefined;
  const selectedStatus = typeof status === "string" && Object.hasOwn(jobStatusLabels, status)
    ? status as JobStatus
    : undefined;
  const jobs = bookingSearch && bookingNumber ? await getJobs(undefined, bookingNumber)
    : selectedDate ? await getJobs()
    : statusSearch ? await getJobs(selectedStatus)
    : [];
  const today = moveDateKey(new Date());

  return (
    <main className={styles.page}>
      <Link href="/">← Uppdrag</Link>
      <h1>Sök uppdrag</h1>
      <form action={searchPath} method="get" className={searchStyles.jobSearch}>
        <label htmlFor="booking-search">Boknings-ID</label>
        <input id="booking-search" name="booking" placeholder="FL-000001" maxLength={13}
          key={typeof booking === "string" ? booking : ""}
          defaultValue={typeof booking === "string" ? booking : ""} required />
        <Button type="submit">Sök uppdrag</Button>
      </form>
      <form action={searchPath} method="get" className={searchStyles.jobSearch}>
        <label htmlFor="date-search">Sök datum</label>
        <input id="date-search" name="date" type="date" min="0001-01-01" max="9999-12-31"
          key={selectedDate ? moveDateKey(selectedDate) : ""}
          defaultValue={selectedDate ? moveDateKey(selectedDate) : ""}
          aria-invalid={invalidDate} aria-describedby={invalidDate ? "date-error" : undefined} required />
        <Button type="submit">Sök</Button>
        {invalidDate && <p id="date-error" role="alert">Ange ett giltigt datum.</p>}
      </form>
      <form action={searchPath} method="get" className={searchStyles.jobSearch}>
        <label htmlFor="status-filter">Status</label>
        <select id="status-filter" name="status" key={selectedStatus ?? ""} defaultValue={selectedStatus ?? ""}>
          <option value="">Alla statusar</option>
          {Object.entries(jobStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <Button type="submit">Filtrera</Button>
      </form>

      {selectedDate && <DateResults jobs={jobs} date={selectedDate} />}
      {(bookingSearch || statusSearch) && (
        <section aria-labelledby="search-results">
          <h2 id="search-results">Sökresultat</h2>
          {bookingSearch && !bookingNumber ? <p role="alert">Ange ett boknings-ID som FL-000001 eller 1.</p>
            : jobs.length ? <JobList jobs={jobs.map((job) => ({ job, activity: activityOn(job, today) }))} />
            : <p>{bookingSearch ? "Inget uppdrag med det boknings-ID:t hittades." : "Inga uppdrag med vald status."}</p>}
        </section>
      )}
    </main>
  );
}
