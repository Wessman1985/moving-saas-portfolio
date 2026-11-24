import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "../../lib/access";
import { isAdmin } from "../../lib/user-role";
import { getPrisma } from "../../lib/prisma";
import styles from "../jobs/new/quote.module.css";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const viewer = await getViewer();
  if (viewer?.role === "vehicle") redirect("/vehicle-view");
  if (viewer) redirect(isAdmin(viewer.role) ? "/admin" : "/my-jobs");
  const setup = (process.env.BOOTSTRAP_ADMIN_TOKEN?.trim().length ?? 0) >= 32 &&
    !await getPrisma().user.findFirst({ where: { role: { in: ["admin", "superadmin"] } }, select: { id: true } });

  return (
    <main className={styles.page}>
      <h1>Logga in</h1>
      <LoginForm />
      {setup && <p><Link href="/setup">Skapa första administratören</Link></p>}
    </main>
  );
}
