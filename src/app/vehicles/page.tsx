import { requireAdmin } from "../../lib/access";
import Link from "next/link";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { formatBookingNumber, parseBookingNumber } from "../../lib/booking-number";
import { vehicleCategory } from "../../lib/vehicle-type";
import { getPrisma } from "../../lib/prisma";
import { moveDateKey } from "../../lib/move-date";
import { jobStatusLabels } from "../jobs/status";
import { AssignmentForm } from "./assignment-form";
import { VehicleForm } from "./vehicle-form";
import { createVehicleAccount, setVehicleAccountActive } from "./actions";
import { VehicleAccountForm } from "./vehicle-account-form";
import searchStyles from "../search.module.css";
import styles from "../jobs/new/quote.module.css";
import "../ui.css";

export default async function VehiclesPage({ searchParams }: {
  searchParams: Promise<{ booking?: string | string[] }>;
}) {
  const viewer = await requireAdmin();
  const canManageAccounts = viewer.role === "superadmin";
  const { booking } = await searchParams;
  const bookingNumber = parseBookingNumber(booking);
  const db = getPrisma();
  const [vehicles, job] = await Promise.all([
    db.vehicle.findMany({ orderBy: { registrationNumber: "asc" },
      include: { accessAccount: canManageAccounts ? { select: { email: true, archivedAt: true } } : false },
    }),
    bookingNumber ? db.job.findUnique({
      where: { bookingNumber },
      select: { id: true, bookingNumber: true, title: true, status: true, vehicleId: true, hasTrailer: true, updatedAt: true,
        scheduledAt: true, unloadingAt: true,
        vehicle: { select: { registrationNumber: true, name: true } } },
    }) : null,
  ]);
  const jobDate = job?.scheduledAt ?? job?.unloadingAt;

  return (
    <main className={styles.page}>
      <Link href="/">← Uppdrag</Link>
      <h1>Fordon</h1>
      <section aria-labelledby="assign-heading">
        <h2 id="assign-heading">Koppla fordon till uppdrag</h2>
        <form action="/vehicles" method="get" className={searchStyles.jobSearch}>
          <label htmlFor="vehicle-booking-search">Boknings-ID</label>
          <input id="vehicle-booking-search" name="booking" placeholder="FL-000001" maxLength={13} required
            defaultValue={typeof booking === "string" ? booking : ""} />
          <Button type="submit">Sök uppdrag</Button>
        </form>
        {booking !== undefined && !job && <p role="status">
          {bookingNumber ? "Inget uppdrag med det boknings-ID:t hittades." : "Ange ett boknings-ID som FL-000001 eller 1."}
        </p>}
        {job && (
          <>
            <p><Link href={`/jobs/${job.id}`}>{formatBookingNumber(job.bookingNumber)} · {job.title}</Link> · {jobStatusLabels[job.status]}</p>
            {(job.status === "QUOTE" || job.status === "WORK_ORDER") ? (
              <AssignmentForm key={job.id} vehicles={vehicles}
                job={{ id: job.id, version: job.updatedAt.toISOString(), vehicleId: job.vehicleId, hasTrailer: job.hasTrailer,
                  day: jobDate ? moveDateKey(jobDate) : "" }} />
            ) : <p>{job.vehicle ? `${job.vehicle.registrationNumber} · ${job.vehicle.name}` : "Inget fordon kopplat"}. Uppdraget är avslutat.</p>}
          </>
        )}
      </section>
      <h2>Registrerade fordon</h2>
      {vehicles.length > 0 && (
        <ul className="m-0 grid grid-cols-1 list-none gap-2.5 p-0">
          {vehicles.map((vehicle) => {
            const category = vehicleCategory(vehicle.type, vehicle.grossWeightKg);
            return (
              <li key={vehicle.id} className="min-w-0">
                <Card className="wrap-anywhere">
                  <strong>{vehicle.registrationNumber} · {vehicle.name}</strong>
                  {category && <span>{category.label} · Behörighet {category.licence}</span>}
                  {vehicle.heightCm && vehicle.grossWeightKg && (
                    <span>{vehicle.heightCm} cm · {vehicle.grossWeightKg} kg</span>
                  )}
                  {canManageAccounts && <VehicleAccountForm
                    account={vehicle.accessAccount ? { email: vehicle.accessAccount.email, active: !vehicle.accessAccount.archivedAt } : null}
                    action={vehicle.accessAccount
                      ? setVehicleAccountActive.bind(null, vehicle.id, !!vehicle.accessAccount.archivedAt)
                      : createVehicleAccount.bind(null, vehicle.id)} />}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <p>Spara med samma registreringsnummer för att uppdatera ett fordon.</p>
      <VehicleForm />
    </main>
  );
}
