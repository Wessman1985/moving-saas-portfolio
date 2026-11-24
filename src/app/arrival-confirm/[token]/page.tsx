import type { Metadata } from "next";
import { arrivalTokenPattern, hashArrivalToken } from "../../../lib/arrival-confirmation";
import { formatBookingNumber } from "../../../lib/booking-number";
import { getPrisma } from "../../../lib/prisma";
import { ConfirmationForm } from "./confirmation-form";
import styles from "../../vehicle-view/vehicle-view.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Bekräfta ankomst",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const dateTime = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm",
});

export default async function ConfirmArrivalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const arrival = arrivalTokenPattern.test(token) ? await getPrisma().vehicleArrival.findFirst({
    where: { confirmationHash: hashArrivalToken(token), confirmationExpiresAt: { gt: new Date() }, customerConfirmedAt: null },
    select: { stop: true, address: true, recordedAt: true, job: { select: { bookingNumber: true } } },
  }) : null;

  return (
    <main className={styles.page}>
      <h1>Bekräfta ankomst</h1>
      {arrival ? (
        <section className={styles.card}>
          <h2>{formatBookingNumber(arrival.job.bookingNumber)} · {arrival.stop === "LOADING" ? "Lastning" : "Lossning"}</h2>
          <p>{arrival.address}</p>
          <p>Fordonets ankomst registrerades {dateTime.format(arrival.recordedAt)}.</p>
          <ConfirmationForm token={token} />
        </section>
      ) : <p>Länken är ogiltig, har gått ut eller har redan använts.</p>}
    </main>
  );
}
