"use client";

import { useState } from "react";
import type { ArrivalStop } from "../../generated/prisma/enums";
import { recordArrival } from "./arrival-action";
import styles from "./vehicle-view.module.css";

export function ArrivalButton({ jobId, stop, recorded }: { jobId: string; stop: ArrivalStop; recorded: boolean }) {
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function report() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setError("Platsdelning kräver att appen öppnas via HTTPS på surfplattan.");
      return;
    }
    setPending(true);
    setError("");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const result = await recordArrival(jobId, stop, coords.latitude, coords.longitude, coords.accuracy);
        if (result.error) setError(result.error);
        else setSaved(true);
      } catch {
        setError("Ankomsten kunde inte sparas. Kontrollera uppkopplingen och försök igen.");
      } finally {
        setPending(false);
      }
    }, problem => {
      setError(problem.code === 1 ? "Tillåt platsåtkomst i webbläsaren och försök igen." : "Ingen aktuell position hittades. Försök igen.");
      setPending(false);
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  }

  if (recorded || saved) return <p className={styles.arrivalSaved} role="status">✓ Ankomst registrerad</p>;
  return (
    <div>
      <button type="button" className={`${styles.button} ${styles.secondary} ${styles.arrivalButton}`}
        disabled={pending} onClick={report}>
        {pending ? "Hämtar position…" : stop === "LOADING" ? "På plats för lastning" : "På plats för lossning"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
