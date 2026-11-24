"use client";

import { useActionState } from "react";
import { Button } from "../../components/ui/button";
import { saveVehicle } from "./actions";
import { vehicleTypes } from "../../lib/vehicle-type";
import styles from "../jobs/new/quote.module.css";

export function VehicleForm() {
  const [state, action, pending] = useActionState(saveVehicle, {});

  return (
    <form action={action} className={`${styles.form} ${styles.editorForm}`}>
      <fieldset disabled={pending}>
        <legend>Lägg till eller uppdatera fordon</legend>
        <label>Namn<input name="name" required maxLength={100} /></label>
        <label>Registreringsnummer<input name="registration" required maxLength={12} /></label>
        <label>Fordonstyp
          <select name="type" defaultValue="" required>
            <option value="">Välj fordonstyp</option>
            {Object.entries(vehicleTypes).map(([value, { label, licence }]) => (
              <option key={value} value={value}>{label} · {licence}</option>
            ))}
          </select>
        </label>
        <label>Höjd i cm<input name="heightCm" type="number" min="100" max="999" required /></label>
        <label>Totalvikt i kg<input name="grossWeightKg" type="number" min="1" max="999999" required /></label>
        <Button type="submit" className="justify-self-start" disabled={pending}>
          {pending ? "Sparar…" : "Spara fordon"}
        </Button>
      </fieldset>
      {state.message && <p role="status">{state.message}</p>}
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
    </form>
  );
}
