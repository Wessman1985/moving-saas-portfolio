"use client";

import { useActionState } from "react";
import { reopenStaffTime } from "./staff-time-action";
import styles from "./job.module.css";

export function ReopenTimeForm({ jobId, userId, signature }: {
  jobId: string;
  userId: string;
  signature: string;
}) {
  const [state, action, pending] = useActionState(reopenStaffTime.bind(null, jobId, userId, signature), {});
  return (
    <form className={styles.actions} action={action}>
      <button type="submit" disabled={pending}>{pending ? "Öppnar…" : "Öppna för ny signering"}</button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
