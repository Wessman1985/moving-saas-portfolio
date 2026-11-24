import { requireAdmin } from "../../../lib/access";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "../../../lib/prisma";
import { jobIdPattern } from "../../jobs/status";
import { CustomerArchive, CustomerDeletion, CustomerEditor } from "../customer-editor";
import styles from "../../jobs/new/quote.module.css";

export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!jobIdPattern.test(id)) notFound();

  const customer = await getPrisma().customer.findUnique({
    where: { id },
    include: { _count: { select: { jobs: true } } },
  });
  if (!customer) notFound();

  const target = { id, version: customer.updatedAt.toISOString() };
  return (
    <main className={styles.page}>
      <Link href={customer.archivedAt ? "/customers?view=archived" : "/customers"}>← Kunder</Link>
      <h1>{customer.name}</h1>
      <CustomerEditor target={target} warning={customer.bookingWarning} values={{
        customerType: customer.type,
        customerName: customer.name,
        billingAddress: customer.billingAddress ?? "",
        billingPostalCode: customer.billingPostalCode ?? "",
        billingCity: customer.billingCity ?? "",
        phone: customer.phone ?? "",
        email: customer.email ?? "",
        organizationNumber: customer.organizationNumber ?? "",
      }} />
      <CustomerArchive target={target} archived={Boolean(customer.archivedAt)} />
      <CustomerDeletion target={target} jobCount={customer._count.jobs} />
    </main>
  );
}
