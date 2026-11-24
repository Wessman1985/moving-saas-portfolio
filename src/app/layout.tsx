import type { ReactNode } from "react";

import { getViewer } from "../lib/access";
import { hasStaffAccess, isAdmin } from "../lib/user-role";
import { Navigation } from "./navigation";
import styles from "./navigation.module.css";
import "./globals.css";

export const metadata = {
  title: "Moving SaaS MVP",
  description: "Moving SaaS samlar offertförfrågningar, fordonsplanering, arbetsorder, tidrapporter och fakturaunderlag för flyttfirmor.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  return (
    <html lang="sv">
      <body>
        <div className={isAdmin(viewer?.role) ? styles.adminLayout : undefined}>
          <Navigation role={viewer?.role ?? null} staffId={viewer?.id} staffAccess={viewer ? hasStaffAccess(viewer) : false} />
          <div className={styles.content}>{children}</div>
        </div>
      </body>
    </html>
  );
}
