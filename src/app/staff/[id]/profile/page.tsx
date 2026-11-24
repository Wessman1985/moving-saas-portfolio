import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperadmin } from "../../../../lib/access";
import { getPrisma } from "../../../../lib/prisma";
import styles from "../../../directory.module.css";
import { decryptBankDetails } from "../../bank-details";
import { saveStaffProfile, setStaffArchived } from "../../profile-actions";
import { ArchiveForm, ProfileForm } from "./profile-form";

export default async function StaffProfilePage({ params }: { params: Promise<{ id: string }> }) {
  await requireSuperadmin();
  const { id } = await params;
  const user = await getPrisma().user.findUnique({
    where: { id },
    select: { name: true, email: true, role: true, archivedAt: true, staffProfile: true },
  });
  if (!user) notFound();
  const profile = user.staffProfile;
  const bankDetails = decryptBankDetails(id, profile?.bankDetails);
  return (
    <main className={styles.page}>
      <Link href="/staff">← Personal</Link>
      <h1>{user.name}</h1>
      <p>Inloggningsadress {user.email}</p>
      {user.role === "staff" && <p><Link href={`/staff/${encodeURIComponent(id)}`}>Visa tidrapporter</Link></p>}
      <ProfileForm action={saveStaffProfile.bind(null, id)} values={{
        name: user.name, address: profile?.address ?? null, postalCode: profile?.postalCode ?? null,
        city: profile?.city ?? null, phone: profile?.phone ?? null, bank: profile?.bank ?? null, ...bankDetails,
      }} />
      {user.role === "staff" && (
        <ArchiveForm action={setStaffArchived.bind(null, id, !user.archivedAt)} archived={!!user.archivedAt} />
      )}
    </main>
  );
}
