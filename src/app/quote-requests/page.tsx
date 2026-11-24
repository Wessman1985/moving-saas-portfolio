import Link from "next/link";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { requireAdmin } from "../../lib/access";
import { formatBookingNumber } from "../../lib/booking-number";
import { getPrisma } from "../../lib/prisma";
import { formatMoveAddress } from "../jobs/new/move-addresses";
import styles from "../directory.module.css";
import "../ui.css";

const dateTime = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm",
});

export default async function QuoteRequestsPage() {
  await requireAdmin();
  const requests = await getPrisma().quoteRequest.findMany({
    orderBy: { createdAt: "desc" }, include: { job: { select: { id: true, bookingNumber: true } } },
  });
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Offertförfrågningar</h1>
        <Link href="/offertforfragan">Öppna kundformuläret</Link>
      </header>
      {requests.length ? (
        <ul className="m-0 grid grid-cols-1 list-none gap-2.5 p-0">
          {requests.map(request => (
            <li key={request.id} className="min-w-0">
              <Card className="items-start gap-3 wrap-anywhere">
                <strong>{request.name}</strong>
                <div><strong>Flytt från</strong> {formatMoveAddress(request.fromStreet, request.fromPostalCode, request.fromCity)}</div>
                <div><strong>Flytt till</strong> {formatMoveAddress(request.toStreet, request.toPostalCode, request.toCity)}</div>
                <div>Mottagen {dateTime.format(request.createdAt)}{request.desiredDate && ` · Önskat datum ${request.desiredDate.toISOString().slice(0, 10)}`}</div>
                {request.job ? (
                  <Link href={`/jobs/${request.job.id}`}>Visa offert {formatBookingNumber(request.job.bookingNumber)}</Link>
                ) : (
                  <Button asChild className="max-w-full text-center">
                    <Link href={`/jobs/new?request=${request.id}`}>Granska och skapa offert</Link>
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      ) : <Card><p className="m-0">Inga offertförfrågningar har kommit in ännu.</p></Card>}
    </main>
  );
}
