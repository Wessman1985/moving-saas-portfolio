"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import type { UserRole } from "../generated/prisma/enums";
import { isAdmin } from "../lib/user-role";
import { SignOut } from "./login/login-form";
import styles from "./navigation.module.css";

const links = [
  { href: "/admin", label: "Översikt" },
  { href: "/", label: "Uppdrag" },
  { href: "/jobs/new", label: "Skapa offert" },
  { href: "/quote-requests", label: "Offertförfrågningar" },
  { href: "/jobs/search", label: "Sök uppdrag" },
  { href: "/vehicles", label: "Fordon" },
  { href: "/staff", label: "Personal" },
  { href: "/customers", label: "Kunder" },
] as const;

export function Navigation({ role, staffId, staffAccess }: { role: UserRole | null; staffId?: string; staffAccess: boolean }) {
  const pathname = usePathname();
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const open = menuFor === pathname;
  const administrative = isAdmin(role);
  const timeLink = staffId ? [{ href: `/staff/${encodeURIComponent(staffId)}/monthly-time`, label: "Tidrapport" }] : [];
  const myJobs = staffAccess ? [{ href: "/my-jobs", label: "Mina uppdrag" }] : [];
  const visibleLinks = role === "vehicle" ? [{ href: "/vehicle-view", label: "Körningar" }] : administrative
    ? [...links, ...myJobs, ...(role === "admin" ? timeLink : [])]
    : [...myJobs, ...timeLink];

  return (
    <header className={styles.header} onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        setMenuFor(null);
        menuButton.current?.focus();
      }
    }}>
      <div className={styles.inner}>
        <Link href={administrative ? "/admin" : role === "vehicle" ? "/vehicle-view" : role === "staff" ? "/my-jobs" : "/login"} className={styles.brand} onClick={() => setMenuFor(null)}>
          <span className={styles.mark} aria-hidden="true">M</span>
          <span>Moving SaaS{administrative && <small className={styles.adminLabel}>{role === "superadmin" ? "Superadmin" : "Administration"}</small>}</span>
        </Link>
        {role && <>
        <button ref={menuButton} type="button" className={styles.toggle}
          aria-expanded={open} aria-controls="main-menu" onClick={() => setMenuFor(open ? null : pathname)}>
          <span className={styles.menuIcon} aria-hidden="true"><i /><i /><i /></span>
          Meny
        </button>
        <nav id="main-menu" aria-label="Huvudmeny" className={styles.nav} data-open={open}>
          {visibleLinks.map(({ href, label }) => {
            const active = href === "/"
              ? pathname === "/" || (pathname.startsWith("/jobs/") && !["/jobs/new", "/jobs/search"].includes(pathname))
              : pathname === href || (pathname.startsWith(`${href}/`) && !(href === "/staff" && role === "admin" && pathname.startsWith(timeLink[0]?.href ?? "/staff/")));
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                onClick={() => setMenuFor(null)}>
                {label}
              </Link>
            );
          })}
          <SignOut />
        </nav>
        </>}
      </div>
    </header>
  );
}
