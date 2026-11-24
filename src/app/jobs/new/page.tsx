import { requireAdmin } from "../../../lib/access";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPrisma } from "../../../lib/prisma";
import { QuoteForm } from "./quote-form";
import { jobIdPattern } from "../status";
import styles from "./quote.module.css";

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ request?: string }> }) {
  await requireAdmin();
  const requestId = (await searchParams).request;
  if (requestId !== undefined && (typeof requestId !== "string" || !jobIdPattern.test(requestId))) notFound();
  const db = getPrisma();
  const [vehicles, request] = await Promise.all([db.vehicle.findMany({
    select: { id: true, name: true, registrationNumber: true, type: true, grossWeightKg: true },
    orderBy: { registrationNumber: "asc" },
  }), requestId ? db.quoteRequest.findUnique({
    where: { id: requestId }, include: { job: { select: { id: true } } },
  }) : null]);
  if (requestId && !request) notFound();
  if (request?.job) redirect(`/jobs/${request.job.id}`);
  return (
    <main className={styles.page}>
      <Link href={request ? "/quote-requests" : "/"}>{request ? "← Offertförfrågningar" : "← Uppdrag"}</Link>
      <h1>Skapa offert</h1>
      {request?.notes && <section><h2>Kundens meddelande</h2><p>{request.notes}</p></section>}
      <QuoteForm vehicles={vehicles} requestId={request?.id} initial={request ? {
        customerValues: {
          customerType: request.customerType, customerName: request.name, email: request.email,
          phone: request.phone, organizationNumber: request.organizationNumber ?? "",
        },
        values: {
          title: `Flytt ${request.fromCity} – ${request.toCity}`.slice(0, 200),
          fromStreet: request.fromStreet, fromPostalCode: request.fromPostalCode, fromCity: request.fromCity,
          toStreet: request.toStreet, toPostalCode: request.toPostalCode, toCity: request.toCity,
          loadingDate: request.desiredDate?.toISOString().slice(0, 10),
          stairCount: request.stairCount?.toString(), elevatorType: request.elevatorType ?? "",
          hasBasement: request.hasBasement ? "yes" : "",
          hasAttic: request.hasAttic ? "yes" : "",
          unloadingStairCount: request.unloadingStairCount?.toString(),
          unloadingElevatorType: request.unloadingElevatorType ?? "",
          unloadingHasBasement: request.unloadingHasBasement ? "yes" : "",
          unloadingHasAttic: request.unloadingHasAttic ? "yes" : "",
          hasHeavyLifting: request.hasHeavyLifting ? "yes" : "",
        },
      } : undefined} />
    </main>
  );
}
