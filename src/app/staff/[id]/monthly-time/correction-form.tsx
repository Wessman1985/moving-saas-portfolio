"use client";

import { useActionState } from "react";
import { Button } from "../../../../components/ui/button";
import { splitDuration } from "../../../../lib/duration";
import styles from "./monthly.module.css";

type State = { error?: string; message?: string };
type Action = (state: State, form: FormData) => Promise<State>;

export function CorrectionForm({ action, minutes, reason }: { action: Action; minutes: number; reason: string }) {
  const [state, submit, pending] = useActionState(action, {});
  const duration = splitDuration(minutes);
  return (
    <details>
      <summary className={styles.correctionToggle}>{reason ? "Ändra förslaget" : "Neka och föreslå ny tid"}</summary>
      <form action={submit} className={styles.form}>
        <fieldset disabled={pending}>
          <div className={styles.duration}>
            <label>Timmar<input name="hours" type="number" min={0} max={24} defaultValue={duration.hours} /></label>
            <label>Minuter<input name="minutes" type="number" min={0} max={59} defaultValue={duration.minutes} /></label>
          </div>
          <label>Orsak till ändringen<textarea name="reason" required rows={3} maxLength={2000} defaultValue={reason} /></label>
          <Button type="submit" name="intent" value="reject">Skicka till medarbetaren</Button>
        </fieldset>
        {state.error && <p role="alert">{state.error}</p>}
      </form>
    </details>
  );
}

export function AcceptCorrection({ action }: { action: Action }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className={styles.approval}>
      <Button type="submit" name="intent" value="accept-correction" disabled={pending}>Bekräfta ändrad tid</Button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
