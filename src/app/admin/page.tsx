import Link from "next/link";
import { requireAdmin } from "../../lib/access";
import { moveDateFormat, moveDateKey, parseMoveDate } from "../../lib/move-date";
import { activityOn, getJobs, JobList } from "../jobs/job-list";
import styles from "./dashboard.module.css";

const cards = [
  { status: "QUOTE", label: "Öppna offerter" },
  { status: "WORK_ORDER", label: "Arbetsorder" },
  { status: "COMPLETED", label: "Utförda uppdrag" },
  { status: "APPROVED", label: "Redo för fakturaunderlag" },
] as const;

const dateFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "full", timeZone: "Europe/Stockholm",
});

export default async function AdminDashboard() {
  await requireAdmin();
  const jobs = await getJobs();
  const now = new Date();
  const today = moveDateKey(now);
  const monday = parseMoveDate(today) ?? new Date(now);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  const week = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(monday);
    date.setUTCDate(date.getUTCDate() + offset);
    return { key: moveDateKey(date), label: moveDateFormat.format(date) };
  });
  const todaysJobs = jobs.flatMap(job => {
    const activity = activityOn(job, today);
    return activity && job.status !== "QUOTE" ? [{ job, activity }] : [];
  });
  const weekJobs = week.flatMap(({ key, label }) => key === today ? [] : jobs.flatMap(job => {
    const activity = activityOn(job, key);
    return activity && job.status !== "QUOTE" ? [{ job, activity: `${label} · ${activity}` }] : [];
  }));

  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.date}><time dateTime={today}>{dateFormat.format(now)}</time></p>
          <h1>Administrationsöversikt</h1>
        </div>
        <Link className={styles.primary} href="/jobs/new">+ Skapa offert</Link>
      </header>
      <ul className={styles.cards} aria-label="Uppdrag per status">
        {cards.map(({ status, label }) => (
          <li key={status}>
            <Link className={styles.card} href={`/jobs/search?status=${status}`}>
              <span>{label}</span>
              <strong>{jobs.filter(job => job.status === status).length}</strong>
            </Link>
          </li>
        ))}
      </ul>
      <div className={styles.schedule}>
      <section aria-labelledby="dashboard-today">
        <div className={styles.sectionHeading}>
          <h2 id="dashboard-today">Dagens flyttar</h2>
          <Link href="/">Visa alla uppdrag</Link>
        </div>
        {todaysJobs.length > 0 ? <JobList jobs={todaysJobs} /> : (
          <p className={styles.empty}>Ingen bokad lastning eller lossning idag.</p>
        )}
      </section>
      <section aria-labelledby="dashboard-week">
        <div className={styles.sectionHeading}>
          <h2 id="dashboard-week">Veckans flyttar</h2>
        </div>
        {weekJobs.length > 0 ? <JobList jobs={weekJobs} /> : (
          <p className={styles.empty}>Inga flyttar är bokade på veckans övriga dagar.</p>
        )}
      </section>
      </div>
    </main>
  );
}
