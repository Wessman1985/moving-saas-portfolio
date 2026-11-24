"use client";

import { useState } from "react";
import styles from "./job.module.css";

export function CopyArrival({ confirmation }: { confirmation: string }) {
  const [state, setState] = useState<"copied" | "manual" | null>(null);
  return (
    <div className={styles.actions}>
      <button type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(confirmation);
          setState("copied");
        } catch {
          setState("manual");
        }
      }}>Kopiera ankomstbekräftelse</button>
      {state === "copied" && <span role="status">Kopierad.</span>}
      {state === "manual" && <textarea aria-label="Ankomstbekräftelse" value={confirmation} readOnly onFocus={event => event.currentTarget.select()} />}
    </div>
  );
}
