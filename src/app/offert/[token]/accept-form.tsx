"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "../../../components/ui/button";
import { acceptOffer } from "./actions";
import styles from "../../jobs/new/quote.module.css";

export function OfferAccepted() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <h2 ref={heading} tabIndex={-1}>Tack! Du har accepterat offerten och flytten är bokad.</h2>;
}

export function AcceptOfferForm({ token, descriptionIds }: { token: string; descriptionIds: string }) {
  const [state, action, pending] = useActionState(acceptOffer.bind(null, token), {});
  if (state.accepted) return <OfferAccepted />;
  return (
    <form action={action} className={styles.form}>
      <Button type="submit" disabled={pending} aria-describedby={descriptionIds}>
        {pending ? "Kontrollerar bokningen…" : "Acceptera och boka flytten"}
      </Button>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
    </form>
  );
}
