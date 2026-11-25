import Link from "next/link";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import "../ui.css";
import { requireVehicleAccount } from "../../lib/access";
import { formatBookingNumber } from "../../lib/booking-number";
import { moveDateKey } from "../../lib/move-date";
import { getPrisma } from "../../lib/prisma";
import { MoveDateTime } from "../jobs/move-date-time";
import { CallCustomer, Navigate } from "./driving-actions";
import { ArrivalButton } from "./arrival-button";
import { FinishStopButton } from "./finish-stop-button";
import styles from "./vehicle-view.module.css";

export default async function VehicleViewPage() {
  const id = await requireVehicleAccount();
  const db = getPrisma();
  const [vehicle, jobs] = await Promise.all([
    db.vehicle.findUniqueOrThrow({ where: { id }, select: { name: true, registrationNumber: true } }),
    db.job.findMany({
      where: { vehicleId: id, status: "WORK_ORDER" },
      orderBy: [{ scheduledAt: "asc" }, { loadingClock: "asc" }, { bookingNumber: "asc" }],
      select: {
        id: true, title: true, bookingNumber: true, fromAddress: true, toAddress: true,
        scheduledAt: true, unloadingAt: true, loadingClock: true, unloadingClock: true,
        customer: { select: { phone: true } },
        arrivals: { where: { vehicleId: id }, select: { stop: true } },
        checklistItems: { where: { completedAt: { not: null } }, select: { label: true } },
      },
    }),
  ]);
  const today = moveDateKey(new Date());
  const todaysJobs = jobs.filter(job => [job.scheduledAt, job.unloadingAt].some(date => date && moveDateKey(date) === today));
  const otherJobs = jobs.filter(job => !todaysJobs.includes(job));

  return (
    <main className={styles.page}>
      <h1>{vehicle.name} · {vehicle.registrationNumber}</h1>
      <section aria-labelledby="today">
        <h2 id="today">Dagens körningar</h2>
        {todaysJobs.length ? <ul className={styles.cards}>{todaysJobs.map(job => (
          <li className="min-w-0" key={job.id}>
            <Card className={`${styles.card} h-full gap-0`}>
              <h3>{job.title}</h3>
              {job.scheduledAt && moveDateKey(job.scheduledAt) === today && (
                <div className={styles.stop}>
                  <strong>Lastning {job.loadingClock && `kl. ${job.loadingClock}`}</strong>
                  <div>{job.fromAddress}</div>
                  <Navigate address={job.fromAddress} label="Navigera till lastning" />
                  <ArrivalButton jobId={job.id} stop="LOADING" recorded={job.arrivals.some(item => item.stop === "LOADING")} />
                  <FinishStopButton jobId={job.id} stop="LOADING" finished={job.checklistItems.some(item => item.label === "Lastning klar")} />
                </div>
              )}
              {job.unloadingAt && moveDateKey(job.unloadingAt) === today && (
                <div className={styles.stop}>
                  <strong>Lossning {job.unloadingClock && `kl. ${job.unloadingClock}`}</strong>
                  <div>{job.toAddress}</div>
                  <Navigate address={job.toAddress} label="Navigera till lossning" />
                  <ArrivalButton jobId={job.id} stop="UNLOADING" recorded={job.arrivals.some(item => item.stop === "UNLOADING")} />
                  <FinishStopButton jobId={job.id} stop="UNLOADING" finished={job.checklistItems.some(item => item.label === "Lossning klar")} />
                </div>
              )}
              <div className={styles.actions}>
                <CallCustomer phone={job.customer.phone} />
                <Button asChild variant="outline" className={`${styles.button} ${styles.secondary}`}>
                  <Link href={`/vehicle-view/${job.id}`}>Visa {formatBookingNumber(job.bookingNumber)}</Link>
                </Button>
              </div>
            </Card>
          </li>
        ))}</ul> : <p>Ingen lastning eller lossning är planerad idag.</p>}
      </section>
      {otherJobs.length > 0 && <details>
        <summary>Övriga tilldelade arbetsorder</summary>
        <ul className={styles.cards}>{otherJobs.map(job => (
          <li className="min-w-0" key={job.id}>
            <Card className={`${styles.card} h-full items-start`}>
              <Button asChild variant="outline" className={`${styles.button} ${styles.secondary}`}>
                <Link href={`/vehicle-view/${job.id}`}>{formatBookingNumber(job.bookingNumber)} · {job.title}</Link>
              </Button>
              <div>Lastning <MoveDateTime date={job.scheduledAt} clock={job.loadingClock} /></div>
            </Card>
          </li>
        ))}</ul>
      </details>}
    </main>
  );
}
