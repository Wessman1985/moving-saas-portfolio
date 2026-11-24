import Link from "next/link";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { requireAdmin } from "../../lib/access";
import { changeRole, createStaff } from "./actions";
import { AccountForm } from "./account-form";
import { RoleForm } from "./role-form";
import { getPrisma } from "../../lib/prisma";
import { activeTemporaryRole } from "../../lib/user-role";
import styles from "../directory.module.css";
import "../ui.css";

const roleLabel = { admin: "Admin", staff: "Personal", superadmin: "Superadmin", vehicle: "Fordon" };
const expiryFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm",
});

export default async function StaffPage() {
  const viewer = await requireAdmin();
  const superadmin = viewer.role === "superadmin";
  const users = await getPrisma().user.findMany({
    where: { role: { not: "vehicle" }, archivedAt: superadmin ? undefined : null },
    orderBy: [{ archivedAt: { sort: "asc", nulls: "first" } }, { name: "asc" }],
    select: {
      id: true, name: true, email: true, role: true, temporaryRole: true, temporaryRoleUntil: true, archivedAt: true,
      _count: { select: { dailyTimeReports: { where: {
        approvedAt: null, isDraft: false,
        OR: [{ correctionReason: null }, { correctionAcceptedAt: { not: null } }],
      } } } },
    },
  });

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Personal</h1>
        {superadmin && <Button asChild><Link href="/staff/payroll">Månadsunderlag för lön</Link></Button>}
      </header>
      <h2>Registrerade användare</h2>
      {users.length === 0 ? <p>Det finns inga registrerade användare ännu.</p> : (
        <ul className="mb-6 mt-0 grid grid-cols-1 list-none gap-3 p-0">
          {users.map(user => {
            const { id, name, email, role, temporaryRoleUntil } = user;
            const temporaryRole = activeTemporaryRole(user);
            return (
              <li key={id} className="min-w-0">
                <Card className="gap-3 wrap-anywhere">
                  <strong>{superadmin ? (
                    <Link href={`/staff/${encodeURIComponent(id)}/profile`}>{name}</Link>
                  ) : name}</strong>
                  <div>{email}</div>
                  <div>Fast roll: {roleLabel[role]}</div>
                  {user.archivedAt && <div>Arkiverad</div>}
                  {temporaryRole && temporaryRoleUntil && (
                    <div>Tillfällig roll: {roleLabel[temporaryRole]} till {expiryFormat.format(temporaryRoleUntil)}</div>
                  )}
                  {(superadmin || viewer.id === id) && (
                    <Button asChild className="self-start">
                      <Link href={`/staff/${encodeURIComponent(id)}/monthly-time`} aria-label={`Månadsrapport för ${name}`}>
                        Månadsrapport
                      </Link>
                    </Button>
                  )}
                  {superadmin && user._count.dailyTimeReports > 0 && (
                    <Link className={`${styles.reviewLink} self-start`} href={`/staff/${encodeURIComponent(id)}/monthly-time/pending`}>
                      {user._count.dailyTimeReports} {user._count.dailyTimeReports === 1 ? "dag väntar" : "dagar väntar"} på godkännande
                    </Link>
                  )}
                  {superadmin && role === "staff" && (
                    <Link className="self-start" href={`/staff/${encodeURIComponent(id)}`} aria-label={`Tidrapporter för ${name}`}>
                      Visa tidrapporter
                    </Link>
                  )}
                  {superadmin && viewer.id !== id && !user.archivedAt && role !== "vehicle" && (
                    <RoleForm action={changeRole.bind(null, id)} role={role} hasTemporaryRole={!!temporaryRole} />
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <AccountForm action={createStaff} />
    </main>
  );
}
