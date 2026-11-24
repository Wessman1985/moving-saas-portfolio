import Link from "next/link";
import { requireViewer } from "../../lib/access";
import { hasStaffAccess } from "../../lib/user-role";
import { formatBookingNumber } from "../../lib/booking-number";
import { getPrisma } from "../../lib/prisma";
import { MoveDateTime } from "../jobs/move-date-time";
import { jobStatusLabels } from "../jobs/status";
import styles from "../directory.module.css";
import { ReportJobTime } from "./[id]/time-form";

export default async function MyJobsPage() {
  const viewer = await requireViewer();
  const jobs = await getPrisma().job.findMany({
    where: { assignedStaff: { some: { id: viewer.id } }, status: { not: "QUOTE" } },
    orderBy: [{ scheduledAt: "asc" }, { bookingNumber: "asc" }],
    select: {
      id: true, bookingNumber: true, title: true, scheduledAt: true, loadingClock: true, status: true,
      completedAt: true, actualMinutes: true,
      timeReports: { where: { userId: viewer.id }, select: { signedAt: true, isDraft: true } },
    },
  });

  return (
    <main className={styles.page}>
      <h1>Mina uppdrag</h1>
      {jobs.length === 0 ? <p>Du har inga tilldelade arbetsorder ännu.</p> : (
        <ul className={styles.list}>
          {jobs.map((job) => (
            <li key={job.id}>
              <Link href={`/my-jobs/${job.id}`}>
                {formatBookingNumber(job.bookingNumber)} · {job.title}
              </Link>
              <div>{jobStatusLabels[job.status]} · <MoveDateTime date={job.scheduledAt} clock={job.loadingClock} /></div>
              {hasStaffAccess(viewer) && job.completedAt && (
                job.timeReports[0]?.isDraft ? <div>Tid hämtad till tidrapporten</div>
                  : job.timeReports[0]?.signedAt ? <div>Tiden är signerad</div>
                  : job.actualMinutes !== null ? <ReportJobTime id={job.id} minutes={job.actualMinutes} />
                  : <div><Link href={`/my-jobs/${job.id}#my-time-heading`}>Ange arbetad tid</Link></div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
