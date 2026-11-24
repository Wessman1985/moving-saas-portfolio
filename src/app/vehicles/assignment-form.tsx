"use client";

import { useActionState, useState } from "react";
import { VehicleSelection, type VehicleOption } from "./vehicle-selection";
import { assignVehicle } from "./assignment-action";
import styles from "../jobs/new/quote.module.css";

export function AssignmentForm({ job, vehicles }: {
  job: { id: string; version: string; vehicleId: string | null; hasTrailer: boolean; day: string };
  vehicles: VehicleOption[];
}) {
  const [state, action, pending] = useActionState(assignVehicle.bind(null, job.id, job.version), {});
  const [day, setDay] = useState(job.day);

  return (
    <form action={action} className={styles.form}>
      <fieldset disabled={pending}>
        <legend>Koppla fordon</legend>
        <label>Datum för kapacitetsvisning<input type="date" min="0001-01-01" max="9999-12-31" value={day}
          onChange={event => setDay(event.target.value)} /></label>
        <VehicleSelection key={`${job.vehicleId ?? "none"}:${job.hasTrailer}`}
          vehicles={vehicles} vehicleId={job.vehicleId}
          hasTrailer={job.hasTrailer} checkboxClassName={styles.checkbox}
          availability={{ jobId: job.id, loading: day, version: job.version }} />
        <button type="submit">{pending ? "Sparar…" : "Spara fordonskoppling"}</button>
        {state.error && <p role="alert" style={{ whiteSpace: "pre-line" }}>{state.error}</p>}
        {state.message && <p role="status">{state.message}</p>}
      </fieldset>
    </form>
  );
}
