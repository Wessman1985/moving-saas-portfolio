import type { Metadata } from "next";
import { Card } from "../../../components/ui/card";
import { formatBookingNumber } from "../../../lib/booking-number";
import { formatDuration } from "../../../lib/duration";
import { parseMoveDate } from "../../../lib/move-date";
import { getPrisma } from "../../../lib/prisma";
import { MoveDateTime } from "../../jobs/move-date-time";
import { estimateOfferTotal, hashOfferToken, isCurrentOffer, offerTokenPattern, readOfferSnapshot } from "../../jobs/offer-link";
import { paymentLabels } from "../../jobs/payment-method";
import styles from "../../jobs/new/quote.module.css";
import { AcceptOfferForm, OfferAccepted } from "./accept-form";
import "../../ui.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Offert för flytt", robots: { index: false, follow: false }, referrer: "no-referrer",
};
const currency = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });

export default async function PublicOfferPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const job = offerTokenPattern.test(token) ? await getPrisma().job.findUnique({
    where: { offerLinkHash: hashOfferToken(token), offerLinkExpiresAt: { gt: new Date() } },
    select: { status: true, quoteStatus: true, quoteAcceptedOnline: true,
      offerSnapshot: true, offerLinkVersion: true, updatedAt: true, estimatedMinutes: true },
  }) : null;
  const accepted = job?.quoteAcceptedOnline && job.quoteStatus === "ACCEPTED";
  const offer = job?.status === "QUOTE" && job.quoteStatus === "SENT" && isCurrentOffer(job)
    ? readOfferSnapshot(job.offerSnapshot) : null;
  const estimatedMinutes = offer?.estimatedMinutes ?? job?.estimatedMinutes ?? null;
  const total = offer ? estimateOfferTotal(offer, estimatedMinutes) : null;

  return (
    <main className={styles.page}>
      <h1>Offert för flytt</h1>
      {accepted ? <OfferAccepted /> : offer && offer.price !== null && offer.paymentMethod ? (
        <>
          <h2>{offer.title}</h2>
          <p>{formatBookingNumber(offer.bookingNumber)}</p>
          <Card className="mb-4 gap-4 wrap-anywhere">
            <section aria-labelledby="offer-loading">
              <h3 id="offer-loading" className="m-0">Lastning</h3>
              <p className="mt-1 mb-0">{offer.fromAddress} · <MoveDateTime date={parseMoveDate(offer.loadingDate ?? "")} clock={offer.loadingClock} /></p>
            </section>
            <section aria-labelledby="offer-unloading">
              <h3 id="offer-unloading" className="m-0">Lossning</h3>
              <p className="mt-1 mb-0">{offer.toAddress} · <MoveDateTime date={parseMoveDate(offer.unloadingDate ?? "")} clock={offer.unloadingClock} /></p>
            </section>
          </Card>
          <section aria-labelledby="offer-summary-heading">
            <Card className="mb-4 wrap-anywhere">
              <h3 id="offer-summary-heading" className="m-0">Sammanfattning före bokning</h3>
              <p id="offer-summary" className="m-0">
                {offer.pricingType === "HOURLY" && `Timpris ${currency.format(Number(offer.price) * (1 + Number(offer.vatPercent) / 100))} per timme inklusive moms.`}
                {estimatedMinutes !== null && ` Uppskattad arbetstid ${formatDuration(estimatedMinutes)}.`}
                {offer.billByStartedHalfHour && " Debitering per påbörjad halvtimme."}
                {total !== null && <>
                  {" "}<strong>{offer.pricingType === "HOURLY" ? "Beräknat totalpris" : "Totalt fastpris"} {currency.format(Number(total))} inklusive moms.</strong>
                  {offer.pricingType === "HOURLY" && " Slutpriset beror på den debiterade arbetstiden."}
                </>}
                {` ${paymentLabels[offer.paymentMethod]}.`}
              </p>
              {offer.items.length > 0 && <ul className="m-0 ps-5">{offer.items.map((item, index) => (
                <li key={index}>{item.description} · {item.quantity} × {currency.format(Number(item.unitPrice) * (1 + Number(item.vatPercent) / 100))} inkl. moms</li>
              ))}</ul>}
            </Card>
          </section>
          <AcceptOfferForm token={token} descriptionIds="offer-summary" />
        </>
      ) : <p>Länken har gått ut, använts eller ersatts. Kontakta flyttfirman för en aktuell offert.</p>}
    </main>
  );
}
