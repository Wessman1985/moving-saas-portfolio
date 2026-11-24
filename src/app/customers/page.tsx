import { requireAdmin } from "../../lib/access";
import Link from "next/link";
import { Button } from "../../components/ui/button";
import { getPrisma } from "../../lib/prisma";
import { CustomerSearch } from "../jobs/new/customer-search";
import styles from "../directory.module.css";
import "../ui.css";

const messages = { created: "Kunden lades till.", updated: "Kunduppgifterna sparades.", deleted: "Kunden raderades.", archived: "Kunden arkiverades.", restored: "Kunden återaktiverades." };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ result?: string; view?: string }> }) {
  await requireAdmin();
  const { result, view } = await searchParams;
  const archived = view === "archived";
  const message = typeof result === "string" && Object.hasOwn(messages, result)
    ? messages[result as keyof typeof messages]
    : null;
  const customers = await getPrisma().customer.findMany({
    where: { archivedAt: archived ? { not: null } : null },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 26,
    select: {
      id: true, type: true, name: true, phone: true, email: true,
      billingAddress: true, billingPostalCode: true, billingCity: true, organizationNumber: true, bookingWarning: true,
    },
  });

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Kunder</h1>
        <Button asChild>
          <Link href="/customers/new"><span aria-hidden="true">+</span> Ny kund</Link>
        </Button>
      </header>
      {message && <p role="status">{message}</p>}
      <p><Link href={archived ? "/customers" : "/customers?view=archived"}>
        {archived ? "Visa aktiva kunder" : "Visa arkiverade kunder"}
      </Link></p>
      {archived && <h2>Arkiverade kunder</h2>}
      <CustomerSearch key={String(archived)} archived={archived} initialCustomers={customers.slice(0, 25)} initialMore={customers.length > 25} />
    </main>
  );
}
