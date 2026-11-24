"use client";

import { useActionState } from "react";
import { Button } from "../../../components/ui/button";
import { formatDuration, maxActualMinutes, splitDuration } from "../../../lib/duration";
import { DurationFields } from "../../jobs/duration-fields";
import styles from "../../jobs/[id]/job.module.css";
import { signTime } from "./time-action";

export function ReportJobTime({ id, minutes }: { id: string; minutes: number }) {
  const [state, action, pending] = useActionState(signTime.bind(null, id), {});

  return (
    <form action={action} className={`${styles.workForm} ${styles.planningForm}`}>
      <p>Registrerad tid före rast: {formatDuration(minutes)}</p>
      <DurationFields prefix="break" label="Rast (valfritt)" maxMinutes={minutes} disabled={pending} />
      <div className={styles.actions}>
        <Button type="submit" name="intent" value="use-job-time" disabled={pending}>
          {pending ? "Öppnar tidrapport…" : "Lägg till i tidrapport"}
        </Button>
      </div>
      {state.error && <span role="alert">{state.error}</span>}
    </form>
  );
}

export function TimeForm({ id, previousMinutes, previousBreakMinutes }: {
  id: string; previousMinutes: number | null; previousBreakMinutes: number;
}) {
  const [state, action, pending] = useActionState(signTime.bind(null, id), {});
  const previous = previousMinutes === null ? null : splitDuration(previousMinutes + previousBreakMinutes);
  const previousBreak = previousBreakMinutes > 0 ? splitDuration(previousBreakMinutes) : null;

  return (
    <form action={action} className={`${styles.workForm} ${styles.planningForm}`}>
      <DurationFields prefix="actual" label="Min tid före rast" maxMinutes={maxActualMinutes} disabled={pending}
        initialHours={previous?.hours.toString()} initialMinutes={previous?.minutes.toString()} />
      <DurationFields prefix="break" label="Rast (valfritt)" maxMinutes={maxActualMinutes} disabled={pending}
        initialHours={previousBreak?.hours.toString()} initialMinutes={previousBreak?.minutes.toString()} />
      <p>När du signerar sparas tiden efter avdrag för rast.</p>
      <div className={styles.actions}>
        <Button type="submit" disabled={pending}>{pending ? "Signerar…" : "Signera min tid"}</Button>
      </div>
      {state.error && <p role="alert">{state.error}</p>}
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
