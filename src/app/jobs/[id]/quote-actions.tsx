"use client";

import { useActionState } from "react";
import { updateQuote } from "./actions";
import type { PaymentMethod } from "../../../generated/prisma/enums";
import { PaymentOptions } from "../payment-method";
import styles from "./job.module.css";

export function QuoteActions({
  id, isQuote, isDraft, bookingWarning, paymentMethod,
}: {
  id: string;
  isQuote: boolean;
  isDraft: boolean;
  bookingWarning: string | null;
  paymentMethod: PaymentMethod | null;
}) {
  const [state, action, pending] = useActionState(updateQuote.bind(null, id), {});

  const warning = state.error ?? (isQuote ? bookingWarning : null);

  return (
    <>
      {isQuote && (
        <form action={action} className={styles.actions}>
          <label className={styles.field}>Betalningssätt
            <select name="paymentMethod" defaultValue={paymentMethod ?? ""} required disabled={pending}>
              <PaymentOptions />
            </select>
          </label>
          <button type="submit" name="intent" value="save-payment" disabled={pending}>Spara betalningssätt</button>
          {isDraft && (
            <button type="submit" name="intent" value="send" disabled={pending}>
              Markera som skickad
            </button>
          )}
          <button type="submit" name="intent" value="accept" disabled={pending}>
            Acceptera offert
          </button>
          <button type="submit" name="intent" value="delete" formNoValidate disabled={pending}
            onClick={event => {
              if (!window.confirm("Ta bort offerten permanent?")) event.preventDefault();
            }}>
            Ta bort offert
          </button>
          {pending && <span role="status">Sparar…</span>}
        </form>
      )}
      {isQuote && isDraft && <p>Markeringen simulerar ett utskick.</p>}
      {state.message && <p role="status">{state.message}</p>}
      {warning && <p className={styles.planningMessage} role={state.error ? "alert" : "status"}>{warning}</p>}
    </>
  );
}
