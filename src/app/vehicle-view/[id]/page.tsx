import Link from "next/link";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import "../../ui.css";
import { notFound } from "next/navigation";
import { requireVehicleAccount } from "../../../lib/access";
import { getPrisma } from "../../../lib/prisma";
import { formatBookingNumber } from "../../../lib/booking-number";
import { jobIdPattern } from "../../jobs/status";
import { MoveDateTime } from "../../jobs/move-date-time";
import { paymentLabels } from "../../jobs/payment-method";
import { elevatorLabels, moveConditionChecks, unloadingConditionChecks } from "../../jobs/move-conditions";
import { CallCustomer, Navigate } from "../driving-actions";
import { ArrivalButton } from "../arrival-button";
import { FinishStopButton } from "../finish-stop-button";
import styles from "../vehicle-view.module.css";

export default async function VehicleJobPage({ params }: { params: Promise<{ id: string }> }) {
  const vehicleId = await requireVehicleAccount();
  const { id } = await params;
  if (!jobIdPattern.test(id)) notFound();
  const job = await getPrisma().job.findUnique({
    where: { id, vehicleId, status: "WORK_ORDER" },
    select: {
      title: true, bookingNumber: true, paymentMethod: true, fromAddress: true, toAddress: true, scheduledAt: true, unloadingAt: true,
      loadingClock: true, unloadingClock: true, areaSquareMeters: true, stairCount: true, elevatorType: true,
      hasBasement: true, hasAttic: true, hasHeavyLifting: true, unloadingStairCount: true,
      unloadingElevatorType: true, unloadingHasBasement: true, unloadingHasAttic: true,
      customer: { select: { name: true, phone: true } },
      arrivals: { where: { vehicleId }, select: { stop: true } },
      checklistItems: { where: { completedAt: { not: null } }, select: { label: true } },
    },
  });
  if (!job) notFound();

  const stops = [
    { label: "Lastning", stop: "LOADING" as const, address: job.fromAddress, date: job.scheduledAt, clock: job.loadingClock,
      stairs: job.stairCount, elevator: job.elevatorType, checks: moveConditionChecks },
    { label: "Lossning", stop: "UNLOADING" as const, address: job.toAddress, date: job.unloadingAt, clock: job.unloadingClock,
      stairs: job.unloadingStairCount, elevator: job.unloadingElevatorType, checks: unloadingConditionChecks },
  ];

  return (
    <main className={styles.page}>
      <Button asChild variant="outline" className={`${styles.button} ${styles.secondary}`}>
        <Link href="/vehicle-view">← Körningar</Link>
      </Button>
      <h1>{job.title}</h1>
      <p>{formatBookingNumber(job.bookingNumber)} · {job.customer.name}</p>
      {job.paymentMethod && <p>Betalningssätt: {paymentLabels[job.paymentMethod]}</p>}
      <CallCustomer phone={job.customer.phone} />
      {job.areaSquareMeters !== null && <p>{job.areaSquareMeters.toString()} m²</p>}
      <div className={styles.cards}>
        {stops.map(stop => (
          <Card key={stop.label} className={`${styles.card} block`}>
            <h2>{stop.label}</h2>
            <p><MoveDateTime date={stop.date} clock={stop.clock} /></p>
            <p className={styles.address}>{stop.address}</p>
            <div className={styles.stopActions}>
              <Navigate address={stop.address} label={`Navigera till ${stop.label.toLowerCase()}`} />
              <ArrivalButton jobId={id} stop={stop.stop} recorded={job.arrivals.some(item => item.stop === stop.stop)} />
              <FinishStopButton jobId={id} stop={stop.stop}
                finished={job.checklistItems.some(item => item.label === `${stop.label} klar`)} />
            </div>
            {stop.stairs !== null && <p>Antal trappor {stop.stairs}</p>}
            {stop.elevator && <p>Hiss {elevatorLabels[stop.elevator]}</p>}
            {stop.checks.filter(([field]) => job[field]).map(([field, label]) => <p key={field}>{label}</p>)}
          </Card>
        ))}
      </div>
    </main>
  );
}
