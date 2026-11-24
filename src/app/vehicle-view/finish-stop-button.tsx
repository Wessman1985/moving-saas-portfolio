"use client";

import { useState } from "react";
import type { ArrivalStop } from "../../generated/prisma/enums";
import { finishStop } from "./finish-stop-action";
import styles from "./vehicle-view.module.css";

export function FinishStopButton({ jobId, stop, finished }: { jobId: string; stop: ArrivalStop; finished: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const loading = stop === "LOADING";
  if (finished) return <p className={styles.arrivalSaved}>✓ {loading ? "Lastning klar" : "Lossning klar"}</p>;
  return (
    <div>
      <button type="button" className={`${styles.button} ${styles.secondary} ${styles.arrivalButton}`} disabled={pending}
        onClick={async () => {
          setPending(true);
          setError("");
          try {
            const result = await finishStop(jobId, stop);
            if (result.error) setError(result.error);
          } catch {
            setError("Stoppet kunde inte avslutas. Försök igen.");
          } finally {
            setPending(false);
          }
        }}>
        {pending ? "Sparar…" : loading ? "Avsluta lastning" : "Avsluta lossning"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
