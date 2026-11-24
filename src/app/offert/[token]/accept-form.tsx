"use client";

import { useActionState } from "react";
import { acceptOffer } from "./actions";
import styles from "../../jobs/new/quote.module.css";

export function AcceptOfferForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptOffer.bind(null, token), {});
  if (state.accepted) return <p role="status">Tack! Du har accepterat offerten och flytten är bokad.</p>;
  return (
    <form action={action} className={styles.form}>
      <button type="submit" disabled={pending}>{pending ? "Kontrollerar bokningen…" : "Acceptera och boka flytten"}</button>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
    </form>
  );
}
