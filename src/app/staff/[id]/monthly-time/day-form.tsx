"use client";

import { useActionState } from "react";
import { splitDuration } from "../../../../lib/duration";
import styles from "./monthly.module.css";

type State = { error?: string; message?: string };

export function DayForm({ action, total, notes, status, admin, revise }: {
  action: (state: State, form: FormData) => Promise<State>;
  total: number | null;
  notes: string;
  status: "unreported" | "reported" | "approved";
  admin: boolean;
  revise: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const duration = total === null ? null : splitDuration(total);
  return (
    <form action={submit} className={styles.form}>
      <fieldset disabled={pending}>
        {(status !== "approved" || revise) && <>
          <div className={styles.duration}>
            <label>Timmar<input name="hours" type="number" min={0} max={24} defaultValue={duration?.hours} /></label>
            <label>Minuter
              {duration === null ? (
                <select name="minutes" defaultValue="">
                  <option value="">Välj minuter</option>
                  <option value="0">00</option>
                  <option value="30">30</option>
                </select>
              ) : <input name="minutes" type="number" min={0} max={59} defaultValue={duration.minutes} />}
            </label>
          </div>
          <label>Övrig information<textarea name="notes" rows={3} maxLength={2000} defaultValue={notes} /></label>
          {revise && <label>Orsak till ändringen<textarea name="reason" rows={2} maxLength={2000} required /></label>}
          <div className={styles.dayActions}>
            {status === "unreported" && <button name="intent" value="save-draft">Spara som orapporterad</button>}
            <button name="intent" value={revise ? "revise" : "report"}>
              {revise ? "Skicka för nytt godkännande" : status === "reported" ? "Spara ändringar" : "Rapportera dagen"}
            </button>
          </div>
        </>}
        {admin && status === "approved" && !revise && <button name="intent" value="reopen">Öppna för ändring</button>}
      </fieldset>
      {state.error && <p role="alert">{state.error}</p>}
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}

export function ApproveDay({ action }: { action: (state: State, form: FormData) => Promise<State> }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit}>
      <button name="intent" value="approve" disabled={pending}>Godkänn sparad tid</button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}

export function QuickDayAction({ action, minutes, notes, label }: {
  action: (state: State, form: FormData) => Promise<State>;
  minutes?: number;
  notes: string;
  label: string;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const duration = minutes === undefined ? null : splitDuration(minutes);
  return (
    <form action={submit} className={styles.quickForm}>
      {duration && <>
        <input type="hidden" name="hours" value={duration.hours} />
        <input type="hidden" name="minutes" value={duration.minutes} />
        <input type="hidden" name="notes" value={notes} />
      </>}
      <button type="submit" name="intent" value={duration ? "report" : "approve"}
        className={styles.quickButton} title={label} aria-label={label} disabled={pending}>
        <span aria-hidden="true">✓</span>
      </button>
      {state.error && <p className={styles.quickError} role="alert">{state.error}</p>}
    </form>
  );
}
