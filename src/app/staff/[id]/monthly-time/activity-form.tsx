"use client";

import { useActionState } from "react";
import { Button } from "../../../../components/ui/button";
import { splitDuration } from "../../../../lib/duration";
import { activityLabels } from "../../time-activities";
import styles from "./monthly.module.css";

type State = { error?: string; message?: string };

export function ActivityForm({ day, action, existing, requiresReason = false }: {
  day: string;
  action: (state: State, form: FormData) => Promise<State>;
  existing?: { category: string; workedMinutes: number; notes: string };
  requiresReason?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const duration = existing && splitDuration(existing.workedMinutes);
  return (
    <details className={styles.day}>
      <summary className={styles.activityToggle}>{existing ? "Ändra aktivitet" : "Lägg till övrig arbetstid"}</summary>
      <form action={submit} className={`${styles.form} ${styles.details}`}>
        <fieldset disabled={pending}>
          {!existing && <label>Datum<input name="day" type="date" defaultValue={day} required /></label>}
          <label>Aktivitet
            <select name="category" defaultValue={existing?.category ?? ""} required>
              <option value="" disabled>Välj aktivitet</option>
              {Object.entries(activityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className={styles.duration}>
            <label>Timmar<input name="hours" type="number" min={0} max={24} defaultValue={duration?.hours} /></label>
            <label>Minuter<input name="minutes" type="number" min={0} max={59} defaultValue={duration?.minutes} /></label>
          </div>
          <label>Anteckning<textarea name="notes" rows={2} maxLength={2000} defaultValue={existing?.notes} /></label>
          {requiresReason && <label>Orsak till ändringen<textarea name="reason" rows={2} maxLength={2000} required /></label>}
          <div className={styles.dayActions}>
            <Button type="submit" name="intent" value="save">{pending ? "Sparar…" : existing ? "Spara ändring" : "Lägg till tid"}</Button>
            {existing && <Button type="submit" variant="outline" name="intent" value="remove" formNoValidate
              onClick={event => { if (!window.confirm("Ta bort den här aktiviteten från tidrapporten?")) event.preventDefault(); }}>
              Ta bort aktivitet
            </Button>}
          </div>
        </fieldset>
        {state.error && <p role="alert">{state.error}</p>}
        {state.message && <p role="status">{state.message}</p>}
      </form>
    </details>
  );
}
