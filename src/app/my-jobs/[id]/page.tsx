import Link from "next/link";
import { Card } from "../../../components/ui/card";
import { notFound } from "next/navigation";
import { requireViewer } from "../../../lib/access";
import { hasStaffAccess } from "../../../lib/user-role";
import { formatBookingNumber } from "../../../lib/booking-number";
import { formatDuration } from "../../../lib/duration";
import { getPrisma } from "../../../lib/prisma";
import { jobIdPattern } from "../../jobs/status";
import { JobStatusBadge } from "../../jobs/job-status-badge";
import { MoveDateTime } from "../../jobs/move-date-time";
import { ReportJobTime, TimeForm } from "./time-form";
import styles from "../../jobs/[id]/job.module.css";
import "../../ui.css";

export default async function MyJobPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer();
  const { id } = await params;
  if (!jobIdPattern.test(id)) notFound();

  const job = await getPrisma().job.findUnique({
    where: { id, assignedStaff: { some: { id: viewer.id } }, status: { not: "QUOTE" } },
    select: {
      completedAt: true, actualMinutes: true,
      timeReports: { where: { userId: viewer.id }, select: { workedMinutes: true, breakMinutes: true, signedAt: true, isDraft: true } },
      bookingNumber: true, title: true, status: true, scheduledAt: true, unloadingAt: true,
      loadingClock: true, unloadingClock: true, fromAddress: true, toAddress: true,
      vehicle: { select: { name: true, registrationNumber: true } },
      checklistItems: { select: { id: true, label: true, completedAt: true }, orderBy: { position: "asc" } },
    },
  });
  if (!job) notFound();

  const report = job.timeReports[0];

  return (
    <main className={styles.page}>
      <div className={styles.topRow}>
        <Link href="/my-jobs">← Mina uppdrag</Link>
        <span className={styles.bookingNumber}>{formatBookingNumber(job.bookingNumber)}</span>
      </div>
      <h1>{job.title}</h1>
      <Card>
        <dl className={styles.details}>
          <dt>Status</dt><dd><JobStatusBadge status={job.status} /></dd>
          <dt>Lastning</dt><dd><MoveDateTime date={job.scheduledAt} clock={job.loadingClock} /></dd>
          <dt>Från</dt><dd>{job.fromAddress}</dd>
          <dt>Lossning</dt><dd><MoveDateTime date={job.unloadingAt} clock={job.unloadingClock} /></dd>
          <dt>Till</dt><dd>{job.toAddress}</dd>
          {job.vehicle && <><dt>Fordon</dt><dd>{job.vehicle.registrationNumber} · {job.vehicle.name}</dd></>}
        </dl>
      </Card>
      {job.checklistItems.length > 0 && (
        <section>
          <h2>Checklista</h2>
          <Card>
            <ul className="m-0 grid gap-2 ps-5">{job.checklistItems.map((item) => (
              <li key={item.id}>{item.label} · {item.completedAt ? "Klar" : "Ej klar"}</li>
            ))}</ul>
          </Card>
        </section>
      )}
      {hasStaffAccess(viewer) && (
        <section aria-labelledby="my-time-heading">
          <h2 id="my-time-heading">Min arbetade tid</h2>
          {report?.signedAt ? (
            <p>{formatDuration(report.workedMinutes)}{report.breakMinutes > 0 && ` efter rast på ${formatDuration(report.breakMinutes)}`} · Signerad {new Intl.DateTimeFormat("sv-SE", {
              dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm",
            }).format(report.signedAt)}</p>
          ) : job.completedAt ? (
            <>
              {report?.isDraft ? <p>Tid hämtad till tidrapporten.</p>
                : job.actualMinutes !== null && <ReportJobTime id={id} minutes={job.actualMinutes} />}
              <TimeForm id={id} previousMinutes={report?.workedMinutes ?? null} previousBreakMinutes={report?.breakMinutes ?? 0} />
            </>
          ) : <p>Du kan signera din tid när arbetsledaren har markerat flytten som utförd.</p>}
        </section>
      )}
    </main>
  );
}
