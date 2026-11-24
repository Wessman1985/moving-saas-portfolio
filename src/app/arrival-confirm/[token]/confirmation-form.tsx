"use client";

import { useActionState } from "react";
import { confirmArrival } from "./actions";
import styles from "../../vehicle-view/vehicle-view.module.css";

export function ConfirmationForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(confirmArrival.bind(null, token), {});
  if (state.message) return <p role="status">{state.message}</p>;
  return (
    <form action={action}>
      <button type="submit" disabled={pending} className={`${styles.button} ${styles.arrivalButton}`}>
        {pending ? "Bekräftar…" : "Bekräfta att fordonet är på plats"}
      </button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
