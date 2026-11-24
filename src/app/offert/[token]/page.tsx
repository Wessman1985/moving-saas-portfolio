import type { Metadata } from "next";
import { formatBookingNumber } from "../../../lib/booking-number";
import { parseMoveDate } from "../../../lib/move-date";
import { getPrisma } from "../../../lib/prisma";
import { MoveDateTime } from "../../jobs/move-date-time";
import { hashOfferToken, isCurrentOffer, offerTokenPattern, readOfferSnapshot } from "../../jobs/offer-link";
import { paymentLabels } from "../../jobs/payment-method";
import styles from "../../jobs/new/quote.module.css";
import { AcceptOfferForm } from "./accept-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Offert för flytt", robots: { index: false, follow: false }, referrer: "no-referrer",
};
const currency = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });

export default async function PublicOfferPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const job = offerTokenPattern.test(token) ? await getPrisma().job.findUnique({
    where: { offerLinkHash: hashOfferToken(token), status: "QUOTE", quoteStatus: "SENT", offerLinkExpiresAt: { gt: new Date() } },
    select: { offerSnapshot: true, offerLinkVersion: true, updatedAt: true },
  }) : null;
  const offer = job && isCurrentOffer(job) ? readOfferSnapshot(job.offerSnapshot) : null;

  return (
    <main className={styles.page}>
      <h1>Offert för flytt</h1>
      {offer && offer.price !== null && offer.paymentMethod ? (
        <>
          <h2>{offer.title}</h2>
          <p>{formatBookingNumber(offer.bookingNumber)}</p>
          <section>
            <h3>Lastning</h3>
            <p>{offer.fromAddress} · <MoveDateTime date={parseMoveDate(offer.loadingDate ?? "")} clock={offer.loadingClock} /></p>
            <h3>Lossning</h3>
            <p>{offer.toAddress} · <MoveDateTime date={parseMoveDate(offer.unloadingDate ?? "")} clock={offer.unloadingClock} /></p>
          </section>
          <section>
            <h3>Pris och betalning</h3>
            <p>{offer.pricingType === "HOURLY" ? "Timpris" : "Fastpris"} {currency.format(Number(offer.price) * (1 + Number(offer.vatPercent) / 100))} inkl. moms
              {offer.pricingType === "HOURLY" && " per timme"}</p>
            {offer.billByStartedHalfHour && <p>Debitering per påbörjad halvtimme.</p>}
            <p>{paymentLabels[offer.paymentMethod]}</p>
            {offer.items.length > 0 && <ul>{offer.items.map((item, index) => (
              <li key={index}>{item.description} · {item.quantity} × {currency.format(Number(item.unitPrice) * (1 + Number(item.vatPercent) / 100))} inkl. moms</li>
            ))}</ul>}
          </section>
          <AcceptOfferForm token={token} />
        </>
      ) : <p>Länken har gått ut, använts eller ersatts. Kontakta flyttfirman för en aktuell offert.</p>}
    </main>
  );
}
