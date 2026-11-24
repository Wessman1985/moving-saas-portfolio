import { requireAdmin } from "../lib/access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "../components/ui/button";
import { moveDateKey } from "../lib/move-date";
import { activityOn, getJobs, JobList, type ListedJob } from "./jobs/job-list";
import styles from "./overview.module.css";

export const dynamic = "force-dynamic";

type SearchParams = {
  created?: string;
  deleted?: string;
  booking?: string | string[];
  date?: string | string[];
  status?: string | string[];
};

export default async function Home({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const { created, deleted, booking, date, status } = await searchParams;
  const filters = new URLSearchParams();
  for (const [name, value] of Object.entries({ booking, date, status })) {
    if (Array.isArray(value)) {
      for (const item of value) filters.append(name, item);
    } else if (value !== undefined) filters.set(name, value);
  }
  if (filters.size) redirect(`/jobs/search?${filters}`);

  const jobs = await getJobs();
  const today = moveDateKey(new Date());
  const todaysJobs: ListedJob[] = [];
  const otherJobs: ListedJob[] = [];

  for (const job of jobs) {
    const activity = activityOn(job, today);
    (activity ? todaysJobs : otherJobs).push({ job, activity });
  }

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <h1>Uppdrag</h1>
        <Button asChild><Link href="/jobs/search">Sök uppdrag</Link></Button>
      </header>
      {created === "quote" && <p role="status">Offerten sparades.</p>}
      {deleted === "quote" && <p role="status">Offerten togs bort.</p>}

      <section aria-labelledby="today">
        <h2 id="today">Dagens flyttar</h2>
        {todaysJobs.length ? <JobList jobs={todaysJobs} /> : <p>Ingen lastning eller lossning är planerad idag.</p>}
      </section>
      <details className={styles.otherJobs}>
        <summary><h2>Övriga uppdrag</h2></summary>
        {otherJobs.length ? <JobList jobs={otherJobs} /> : <p>Inga övriga uppdrag.</p>}
      </details>
    </main>
  );
}
