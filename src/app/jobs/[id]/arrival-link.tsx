"use client";

import { useState } from "react";
import { createArrivalLink } from "./arrival-confirmation-action";
import type { ArrivalStop } from "../../../generated/prisma/enums";
import styles from "./job.module.css";

export function ArrivalLink({ jobId, vehicleId, stop }: { jobId: string; vehicleId: string; stop: ArrivalStop }) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function generate() {
    setPending(true);
    setError("");
    setCopied(false);
    try {
      const result = await createArrivalLink(jobId, vehicleId, stop);
      if (result.path) setLink(new URL(result.path, window.location.origin).href);
      else setError(result.error ?? "Länken kunde inte skapas.");
    } catch {
      setError("Länken kunde inte skapas. Försök igen.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.actions}>
      <button type="button" disabled={pending} onClick={generate}>{link ? "Skapa ny engångslänk" : "Skapa engångslänk"}</button>
      {link && <>
        <input aria-label="Engångslänk för ankomst" value={link} readOnly onFocus={event => event.currentTarget.select()} />
        <button type="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          } catch {
            setError("Markera och kopiera länken från fältet.");
          }
        }}>Kopiera länk</button>
        <span role="status">{copied ? "Länken kopierades." : "Länken gäller i 24 timmar."}</span>
      </>}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
