import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getPrisma } from "../../lib/prisma";
import styles from "../jobs/new/quote.module.css";
import { AccountForm } from "../staff/account-form";
import { createFirstAdmin } from "./actions";

export default async function SetupPage() {
  await connection();
  if ((process.env.BOOTSTRAP_ADMIN_TOKEN?.trim().length ?? 0) < 32 ||
      await getPrisma().user.findFirst({ where: { role: { in: ["admin", "superadmin"] } }, select: { id: true } })) {
    redirect("/login");
  }

  return (
    <main className={styles.page}>
      <h1>Skapa administratör</h1>
      <AccountForm action={createFirstAdmin} setup />
    </main>
  );
}
