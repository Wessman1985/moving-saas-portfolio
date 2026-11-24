import Link from "next/link";
import { Badge } from "../../components/ui/badge";
import { Card } from "../../components/ui/card";
import type { JobStatus } from "../../generated/prisma/enums";
import { moveDateKey } from "../../lib/move-date";
import { formatBookingNumber } from "../../lib/booking-number";
import { getPrisma } from "../../lib/prisma";
import { MoveDateTime } from "./move-date-time";
import { jobStatusLabels, quoteStatusLabels } from "./status";
import styles from "../overview.module.css";
import "../ui.css";

const currency = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });
const dateTime = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm",
});

export function getJobs(status?: JobStatus, bookingNumber?: number) {
  return getPrisma().job.findMany({
    where: { status, bookingNumber },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      bookingNumber: true,
      title: true,
      status: true,
      quoteStatus: true,
      scheduledAt: true,
      unloadingAt: true,
      loadingClock: true,
      unloadingClock: true,
      fromAddress: true,
      toAddress: true,
      pricingType: true,
      fixedPrice: true,
      hourlyRate: true,
      quoteAcceptedAt: true,
      customer: { select: { name: true } },
      vehicle: { select: { name: true, registrationNumber: true } },
      assignedStaff: { select: { id: true, name: true }, orderBy: { name: "asc" } },
    },
  });
}

export type Job = Awaited<ReturnType<typeof getJobs>>[number];
export type ListedJob = { job: Job; activity: string | null };

export function activityOn(job: Job, date: string, includeBetween = false) {
  const loadingDate = job.scheduledAt && moveDateKey(job.scheduledAt);
  const unloadingDate = job.unloadingAt && moveDateKey(job.unloadingAt);
  const loading = loadingDate === date;
  const unloading = unloadingDate === date;
  if (loading && unloading) return "Lastning och lossning";
  if (loading) return "Lastning";
  if (unloading) return "Lossning";
  if (includeBetween && loadingDate && unloadingDate && loadingDate < date && date < unloadingDate) {
    return "Mellan lastning och lossning";
  }
  return null;
}

function JobDetails({ job }: { job: Job }) {
  const hourly = job.pricingType === "HOURLY";
  const price = hourly ? job.hourlyRate : job.fixedPrice;

  return (
    <details className={styles.details}>
      <summary>Detaljer</summary>
      <dl>
        <div><dt>Uppdragsstatus</dt><dd>{jobStatusLabels[job.status]}</dd></div>
        <div><dt>Offertstatus</dt><dd>{quoteStatusLabels[job.quoteStatus]}</dd></div>
        <div><dt>Kund</dt><dd>{job.customer.name}</dd></div>
        <div><dt>Lastningsdatum</dt><dd><MoveDateTime date={job.scheduledAt} clock={job.loadingClock} /></dd></div>
        <div><dt>Lossningsdatum</dt><dd><MoveDateTime date={job.unloadingAt} clock={job.unloadingClock} /></dd></div>
        <div><dt>Från</dt><dd>{job.fromAddress}</dd></div>
        <div><dt>Till</dt><dd>{job.toAddress}</dd></div>
        <div>
          <dt>{hourly ? "Timpris" : "Fastpris"}</dt>
          <dd>{price ? `${currency.format(price.toNumber())}${hourly ? "/timme" : ""} exkl. moms` : "Saknas"}</dd>
        </div>
        {job.quoteAcceptedAt && (
          <div><dt>Accepterad</dt><dd>
            <time dateTime={job.quoteAcceptedAt.toISOString()}>{dateTime.format(job.quoteAcceptedAt)}</time>
          </dd></div>
        )}
      </dl>
    </details>
  );
}

export function JobList({ jobs }: { jobs: ListedJob[] }) {
  return (
    <ul className={styles.list}>
      {jobs.map(({ job, activity }) => (
        <li key={`${job.id}:${activity ?? ""}`}>
          <Card className={styles.job}>
            <div className={styles.row}>
              <div>
                {job.scheduledAt && (
                  <p className={styles.loadingDate}>Lastning <MoveDateTime date={job.scheduledAt} clock={job.loadingClock} /></p>
                )}
                <Link className={styles.title} href={`/jobs/${job.id}`}>{job.title}</Link>
                <p className={styles.customer}>{formatBookingNumber(job.bookingNumber)} · {job.customer.name}{activity && ` · ${activity}`}</p>
              </div>
              <Badge className={styles.status} data-status={job.status}>
                {jobStatusLabels[job.status]}
                {job.status === "QUOTE" && ` · ${quoteStatusLabels[job.quoteStatus]}`}
              </Badge>
            </div>
            <details className={styles.details}>
              <summary>Planering</summary>
              <div className={styles.planningSections}>
                <section>
                  <h3>Tilldelat fordon</h3>
                  <p>{job.vehicle ? `${job.vehicle.registrationNumber} · ${job.vehicle.name}` : "Inget fordon tilldelat."}</p>
                </section>
                <section>
                  <h3>Tilldelad personal</h3>
                  {job.assignedStaff.length ? (
                    <ul>{job.assignedStaff.map((person) => <li key={person.id}>{person.name}</li>)}</ul>
                  ) : <p>Ingen personal tilldelad.</p>}
                </section>
              </div>
            </details>
            <JobDetails job={job} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
