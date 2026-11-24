import { requireAdmin } from "../../../lib/access";
import Link from "next/link";
import { Card } from "../../../components/ui/card";
import { JobStatusBadge } from "../job-status-badge";
import "../../ui.css";
import { notFound } from "next/navigation";
import { formatDuration } from "../../../lib/duration";
import { moveDateKey } from "../../../lib/move-date";
import { formatBookingNumber } from "../../../lib/booking-number";
import { getPrisma } from "../../../lib/prisma";
import { bookingPlanError, capacityError, planningTimes, previousStopAddresses, truckFields } from "../booking-capacity";
import { elevatorLabels, moveConditionChecks, unloadingConditionChecks } from "../move-conditions";
import { CustomerWarning } from "../customer-warning";
import { MoveDateTime } from "../move-date-time";
import { jobIdPattern, quoteStatusLabels } from "../status";
import { CustomerForm } from "./customer-form";
import { JobItems } from "./job-items";
import { MoveDateForm } from "./move-date-form";
import { InvoiceButton } from "./invoice-button";
import { QuoteActions } from "./quote-actions";
import { ReopenTimeForm } from "./reopen-time-form";
import { CopyArrival } from "./copy-arrival";
import { OfferLinkButton } from "./offer-link-button";
import { ArrivalLink } from "./arrival-link";
import { arrivalNeedsReview } from "../../vehicle-view/arrival-status";
import { paymentLabels } from "../payment-method";
import { StaffForm } from "./staff-form";
import { WorkOrderForm } from "./work-order-form";
import { standardChecklist, standardChecklistKey } from "./work-order-checklist";
import styles from "./job.module.css";

const currency = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });
const dateTime = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm",
});

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireAdmin();
  const canReviewStaffTime = viewer.role === "superadmin";
  const { id } = await params;
  if (!jobIdPattern.test(id)) notFound();

  const job = await getPrisma().job.findUnique({
    where: { id },
    include: {
      customer: true,
      arrivals: { orderBy: { recordedAt: "asc" } },
      timeReports: canReviewStaffTime ? { select: { userId: true, workedMinutes: true, signedAt: true } } : false,
      assignedStaff: { select: { id: true, name: true, archivedAt: true }, orderBy: { name: "asc" } },
      vehicle: { select: { ...truckFields, name: true, registrationNumber: true } },
      items: { orderBy: [{ position: "asc" }, { id: "asc" }] },
      checklistItems: { orderBy: [{ position: "asc" }, { id: "asc" }] },
    },
  });
  if (!job) notFound();

  const conditions = moveConditionChecks.filter(([name]) => job[name]).map(([, label]) => label);
  const unloadingConditions = unloadingConditionChecks.filter(([name]) => job[name]).map(([, label]) => label);
  const hourly = job.pricingType === "HOURLY";
  const price = hourly ? job.hourlyRate : job.fixedPrice;

  const completed = job.status === "COMPLETED";
  const editable = job.status === "WORK_ORDER" || completed;
  const open = job.status === "QUOTE" || job.status === "WORK_ORDER";
  const customerEditable = open || completed;
  const reports = new Map(job.timeReports?.map((report) => [report.userId, report]));
  const customer = job.customer;
  const [vehicles, people] = open ? await Promise.all([getPrisma().vehicle.findMany({
    select: { id: true, name: true, registrationNumber: true, type: true, grossWeightKg: true },
    orderBy: { registrationNumber: "asc" },
  }), getPrisma().user.findMany({
    where: { role: "staff", archivedAt: null },
    orderBy: { name: "asc" }, select: { id: true, name: true },
  })]) : [[], []];
  const plan = planningTimes(job);
  const [bookingWarning, previousAddresses] = await Promise.all([
    job.status === "QUOTE" && !bookingPlanError(job) ? capacityError(getPrisma(), id, job) : null,
    open ? previousStopAddresses(getPrisma(), id, job) : null,
  ]);
  const quotePlanningKey = JSON.stringify([
    job.id, job.scheduledAt, job.unloadingAt, job.loadingClock, job.unloadingClock,
    job.plannedLoadingMinutes, job.plannedUnloadingMinutes, job.vehicleId, job.hasTrailer,
    job.loadingTravelFrom, job.loadingTravelMinutes, job.unloadingTravelFrom, job.unloadingTravelMinutes,
  ]);
  const checklist = editable && job.checklistItems.length === 0
    ? standardChecklist.map(({ label, position }) => ({
        id: standardChecklistKey(position), label, completed: false,
      }))
    : job.checklistItems.map(({ id, label, completedAt }) => ({
        id, label, completed: completedAt !== null,
      }));

  return (
    <main className={styles.page}>
      <div className={styles.topRow}>
        <Link href="/">← Uppdrag</Link>
        <span className={styles.bookingNumber}>{formatBookingNumber(job.bookingNumber)}</span>
      </div>
      <h1>{job.title}</h1>
      <Card className="mb-5">
        <dl className={styles.details}>
          <dt>Uppdragsstatus</dt><dd><JobStatusBadge status={job.status} /></dd>
          <dt>Offertstatus</dt><dd>{quoteStatusLabels[job.quoteStatus]}</dd>
          <dt>Kund</dt><dd>{customer.name}</dd>
          {job.vehicle && <><dt>Fordon</dt><dd>{job.vehicle.registrationNumber} · {job.vehicle.name}{job.hasTrailer && " · Med släp"}</dd></>}
          {!customerEditable && <>
            <dt>Kundtyp</dt><dd>{customer.type === "COMPANY" ? "Företag" : "Privatperson"}</dd>
            {customer.phone && <><dt>Telefon</dt><dd>{customer.phone}</dd></>}
            {customer.email && <><dt>E-post</dt><dd>{customer.email}</dd></>}
            {(customer.billingAddress || customer.billingPostalCode || customer.billingCity) && (
              <><dt>Fakturaadress</dt>
                <dd>{[customer.billingAddress, [customer.billingPostalCode, customer.billingCity].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</dd></>
            )}
            {customer.organizationNumber && <><dt>Organisationsnummer</dt><dd>{customer.organizationNumber}</dd></>}
            {job.customerReference && <><dt>Er referens</dt><dd>{job.customerReference}</dd></>}
          </>}
          <dt>Lastningsdatum</dt>
          <dd><MoveDateTime date={job.scheduledAt} clock={job.loadingClock} /></dd>
          <dt>Lossningsdatum</dt>
          <dd><MoveDateTime date={job.unloadingAt} clock={job.unloadingClock} /></dd>
          <dt>Från</dt><dd>{job.fromAddress}</dd>
          <dt>Till</dt><dd>{job.toAddress}</dd>
          {job.areaSquareMeters != null && (
            <><dt>Yta vid lastning</dt><dd>{job.areaSquareMeters.toString().replace(".", ",")} m²</dd></>
          )}
          {job.stairCount != null && <><dt>Trappor vid lastning</dt><dd>{job.stairCount}</dd></>}
          {job.elevatorType && <><dt>Hiss vid lastning</dt><dd>{elevatorLabels[job.elevatorType]}</dd></>}
          {conditions.length > 0 && <><dt>Tillval vid lastning</dt><dd>{conditions.join(", ")}</dd></>}
          {job.unloadingStairCount != null && <><dt>Trappor vid lossning</dt><dd>{job.unloadingStairCount}</dd></>}
          {job.unloadingElevatorType && <><dt>Hiss vid lossning</dt><dd>{elevatorLabels[job.unloadingElevatorType]}</dd></>}
          {unloadingConditions.length > 0 && <><dt>Tillval vid lossning</dt><dd>{unloadingConditions.join(", ")}</dd></>}
          <dt>{hourly ? "Timpris" : "Fastpris"}</dt>
          <dd>{price ? `${currency.format(price.toNumber())}${hourly ? "/timme" : ""} exkl. moms` : "Saknas"}</dd>
          {job.estimatedMinutes != null && (
            <><dt>Uppskattad tid</dt><dd>{formatDuration(job.estimatedMinutes)}</dd></>
          )}
          {job.quoteSentAt && (
            <><dt>Markerad som skickad</dt><dd>{dateTime.format(job.quoteSentAt)}</dd></>
          )}
          {job.quoteAcceptedAt && (
            <><dt>Accepterad</dt><dd>{dateTime.format(job.quoteAcceptedAt)}</dd></>
          )}
          {!editable && job.actualMinutes != null && (
            <><dt>Faktisk arbetstid</dt><dd>{formatDuration(job.actualMinutes)}</dd></>
          )}
          {hourly && job.billByStartedHalfHour && <><dt>Debitering</dt><dd>Per påbörjad halvtimme</dd></>}
          {job.completedAt && <><dt>Utförd</dt><dd>{dateTime.format(job.completedAt)}</dd></>}
          {job.approvedAt && (
            <><dt>Kundgodkännande</dt><dd>{job.approvedByName} · {dateTime.format(job.approvedAt)}</dd></>
          )}
        </dl>
      </Card>
      {customerEditable && (
        <CustomerForm jobId={id} version={customer.updatedAt.toISOString()}
          values={{
            customerType: customer.type,
            customerName: customer.name,
            phone: customer.phone ?? "",
            email: customer.email ?? "",
            billingAddress: customer.billingAddress ?? "",
            billingPostalCode: customer.billingPostalCode ?? "",
            billingCity: customer.billingCity ?? "",
            organizationNumber: customer.organizationNumber ?? "",
            customerReference: job.customerReference ?? "",
          }} />
      )}
      {open && (
        <MoveDateForm id={id}
          currentLoading={job.scheduledAt ? moveDateKey(job.scheduledAt) : ""}
          currentUnloading={job.unloadingAt ? moveDateKey(job.unloadingAt) : ""}
          loadingClock={job.loadingClock ?? ""}
          unloadingClock={job.unloadingClock ?? ""}
          version={job.updatedAt.toISOString()}
          vehicles={vehicles} previousAddresses={previousAddresses} automaticRouting={Boolean(process.env.HERE_API_KEY)}
          travel={{
            vehicleId: job.vehicleId, hasTrailer: job.hasTrailer,
            loadingTravelFrom: job.loadingTravelFrom, loadingTravelMinutes: job.loadingTravelMinutes,
            unloadingTravelFrom: job.unloadingTravelFrom, unloadingTravelMinutes: job.unloadingTravelMinutes,
          }}
          loadingMinutes={plan.loadingMinutes} unloadingMinutes={plan.unloadingMinutes} />
      )}
      {job.status === "APPROVED" && <InvoiceButton id={id} />}
      {job.status === "INVOICE_READY" && <Link href={`/jobs/${id}/invoice`}>Visa fakturaunderlag</Link>}
      {open && <Link href={`/vehicles?booking=${formatBookingNumber(job.bookingNumber)}`}>Koppla fordon på fordonssidan</Link>}
      <section aria-labelledby="assigned-staff">
        <h2 id="assigned-staff">Personal</h2>
        {open ? (
          <>
            <StaffForm id={id} version={job.updatedAt.toISOString()} people={people}
              assigned={job.assignedStaff.map((person) => person.id)} />
            {job.assignedStaff.filter(person => person.archivedAt).map(person => (
              <p key={person.id}>{person.name} · Arkiverad</p>
            ))}
          </>
        ) : <p>{job.assignedStaff.map((person) => person.name).join(", ") || "Ingen personal tilldelad."}</p>}
      </section>
      {job.arrivals.length > 0 && (
        <section aria-labelledby="arrival-heading">
          <h2 id="arrival-heading">Ankomstregistreringar</h2>
          <ul>{job.arrivals.map(arrival => {
            const stop = arrival.stop === "LOADING" ? "lastning" : "lossning";
            const when = dateTime.format(arrival.recordedAt);
            const accuracy = Math.round(arrival.accuracy);
            const review = arrivalNeedsReview(arrival.accuracy, arrival.distance);
            const verification = review ? "Behöver granskas."
              : arrival.distance === null ? "Avståndet till adressen kunde inte kontrolleras." : "";
            const confirmation = [`${formatBookingNumber(job.bookingNumber)}: ${arrival.vehicleName} registrerade ankomst för ${stop} ${when}.`,
              `Planerad adress: ${arrival.address}. Uppskattad positionsnoggrannhet: ${accuracy} m.`, verification,
              arrival.customerConfirmedAt ? `Ankomsten bekräftades via engångslänken ${dateTime.format(arrival.customerConfirmedAt)}.` : "",
            ].filter(Boolean).join(" ");
            return (
              <li key={`${arrival.vehicleId}-${arrival.stop}`}>
                <strong>{arrival.stop === "LOADING" ? "Lastning" : "Lossning"} · {arrival.vehicleName}</strong>
                <div><time dateTime={arrival.recordedAt.toISOString()}>{when}</time> · {arrival.address}</div>
                <div>Positionsnoggrannhet cirka {accuracy} m
                  {arrival.distance !== null && ` · Avstånd till adressen cirka ${Math.round(arrival.distance)} m`}
                </div>
                {verification && <div>{verification}</div>}
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${arrival.latitude},${arrival.longitude}`)}`}
                  target="_blank" rel="noreferrer">Visa registrerad position</a>
                <CopyArrival confirmation={confirmation} />
                {arrival.customerConfirmedAt ? (
                  <div>Bekräftad via engångslänk <time dateTime={arrival.customerConfirmedAt.toISOString()}>{dateTime.format(arrival.customerConfirmedAt)}</time></div>
                ) : (
                  <ArrivalLink jobId={id} vehicleId={arrival.vehicleId} stop={arrival.stop} />
                )}
              </li>
            );
          })}</ul>
        </section>
      )}
      {canReviewStaffTime && job.completedAt && (
        <section aria-labelledby="staff-time-heading">
          <h2 id="staff-time-heading">Personalens tidrapporter</h2>
          {job.assignedStaff.length ? (
            <ul>
              {job.assignedStaff.map((person) => {
                const report = reports.get(person.id);
                return (
                  <li key={person.id}>
                    <strong>{person.name}</strong>{" · "}
                    {report?.signedAt ? (
                      <>
                        {formatDuration(report.workedMinutes)} · Signerad {dateTime.format(report.signedAt)}
                        <ReopenTimeForm jobId={id} userId={person.id} signature={report.signedAt.toISOString()} />
                      </>
                    ) : report ? "Öppnad för ny signering" : "Väntar på signering"}
                  </li>
                );
              })}
            </ul>
          ) : <p>Ingen personal är tilldelad.</p>}
        </section>
      )}
      {open && <CustomerWarning note={customer.bookingWarning} />}
      <QuoteActions key={quotePlanningKey} id={id} isQuote={job.status === "QUOTE"} isDraft={job.quoteStatus === "DRAFT"} bookingWarning={bookingWarning} paymentMethod={job.paymentMethod} />
      {job.status === "QUOTE" && <OfferLinkButton id={id} />}
      {job.quoteAcceptedOnline && job.quoteAcceptedAt && <p>Kunden accepterade offerten via offertlänken {dateTime.format(job.quoteAcceptedAt)}.</p>}
      {job.status !== "QUOTE" && job.paymentMethod && <p>Betalningssätt: {paymentLabels[job.paymentMethod]}</p>}
      {(editable || job.items.length > 0) && (
        <JobItems jobId={id} version={job.updatedAt.toISOString()} editable={editable}
          items={job.items.map(({ id, description, quantity, unitPrice, vatPercent }) => ({
            id, description, quantity: quantity.toString(),
            unitPrice: unitPrice.toFixed(2), vatPercent: vatPercent.toString(),
          }))} />
      )}
      {job.status !== "QUOTE" && (
        <WorkOrderForm id={id} version={job.updatedAt.toISOString()} editable={editable} completed={completed}
          hourly={hourly} actualMinutes={job.actualMinutes} items={checklist} />
      )}
    </main>
  );
}
