import { requireAdmin } from "../../../../lib/access";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDuration } from "../../../../lib/duration";
import { getPrisma } from "../../../../lib/prisma";
import { jobIdPattern } from "../../status";
import { isPaymentMethod, paymentLabels } from "../../payment-method";
import { readInvoiceSnapshot } from "../invoice-snapshot";
import { PrintButton } from "./print-button";
import styles from "./invoice.module.css";

const dateTime = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm",
});

function decimal(value: string) {
  const [whole, fraction] = value.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return fraction ? `${grouped},${fraction}` : grouped;
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!jobIdPattern.test(id)) notFound();

  const job = await getPrisma().job.findUnique({
    where: { id },
    select: { status: true, invoiceSnapshot: true },
  });
  if (job?.status !== "INVOICE_READY") notFound();

  const invoice = readInvoiceSnapshot(job.invoiceSnapshot, id);
  if (!invoice) {
    return <main className={styles.page}>
      <Link href={`/jobs/${id}`}>← Uppdrag</Link>
      <h1>Fakturaunderlag</h1>
      <p>Det sparade underlaget har ett format som inte kan visas.</p>
    </main>;
  }

  return (
    <main className={styles.page}>
      <nav className={styles.controls} aria-label="Fakturaunderlag">
        <Link href={`/jobs/${id}`}>← Uppdrag</Link>
        <PrintButton />
      </nav>
      <h1>Fakturaunderlag</h1>
      <p>{invoice.title} · {dateTime.format(new Date(invoice.preparedAt))}</p>
      <div className={styles.details}>
        <section>
          <h2>Kund</h2>
          <p>{invoice.customer.name}</p>
          {invoice.customer.organizationNumber && <p>Org.nr {invoice.customer.organizationNumber}</p>}
          {invoice.customer.billingAddress && <p>{invoice.customer.billingAddress}</p>}
          {(invoice.customer.billingPostalCode || invoice.customer.billingCity) &&
            <p>{invoice.customer.billingPostalCode} {invoice.customer.billingCity}</p>}
          {invoice.customer.phone && <p>Telefon {invoice.customer.phone}</p>}
          {invoice.customerReference && <p>Er referens {invoice.customerReference}</p>}
          {invoice.customer.email && <p>{invoice.customer.email}</p>}
        </section>
        <section>
          <h2>Flytt</h2>
          <p>Från {invoice.fromAddress}</p>
          <p>Till {invoice.toAddress}</p>
          {isPaymentMethod(invoice.paymentMethod) && <p>Betalningssätt {paymentLabels[invoice.paymentMethod]}</p>}
          {invoice.actualMinutes != null && <p>Faktisk arbetstid {formatDuration(invoice.actualMinutes)}</p>}
          {invoice.billedMinutes != null && <p>Debiterad tid {formatDuration(invoice.billedMinutes)} · Påbörjad halvtimme</p>}
          <p>Godkänd av {invoice.approval.name} · {dateTime.format(new Date(invoice.approval.at))}</p>
        </section>
      </div>
      <h2>Specifikation</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr>
            <th scope="col">Beskrivning</th><th scope="col">Mängd</th>
            <th scope="col">À-pris</th><th scope="col">Moms</th><th scope="col">Exkl. moms</th>
          </tr></thead>
          <tbody>{invoice.lines.map((line, index) => (
            <tr key={index}>
              <td>{line.description}</td><td>{index === 0 && invoice.billedMinutes != null
                ? formatDuration(invoice.billedMinutes) : `${decimal(line.quantity)} ${line.unit}`.trim()}</td>
              <td>{decimal(line.unitPrice)} kr</td><td>{decimal(line.vatPercent)} %</td>
              <td>{decimal(line.net)} kr</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <dl className={styles.totals}>
        <dt>Summa exkl. moms</dt><dd>{decimal(invoice.totals.net)} kr</dd>
        <dt>Moms</dt><dd>{decimal(invoice.totals.vat)} kr</dd>
        <dt>Summa inkl. moms</dt><dd>{decimal(invoice.totals.gross)} kr</dd>
      </dl>
    </main>
  );
}
