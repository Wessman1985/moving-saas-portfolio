"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "../../../components/ui/button";
import { searchCustomers, type CustomerMatch } from "./customer-search-action";
import { CustomerWarning } from "../customer-warning";
import searchStyles from "../../search.module.css";
import styles from "./quote.module.css";

const filters = [
  ["firstName", "Förnamn eller företagsnamn"],
  ["lastName", "Efternamn"],
  ["address", "Fakturaadress"],
  ["city", "Ort"],
  ["organizationNumber", "Organisationsnummer"],
] as const;

function customerAddress(customer: CustomerMatch) {
  return [
    customer.billingAddress,
    [customer.billingPostalCode, customer.billingCity].filter(Boolean).join(" "),
  ].filter(Boolean).join(", ");
}

export function CustomerSearch({ onSelect, initialCustomers, initialMore, archived = false }: {
  onSelect?: (customer: CustomerMatch) => void;
  initialCustomers?: CustomerMatch[];
  initialMore?: boolean;
  archived?: boolean;
}) {
  const [state, action, pending] = useActionState(searchCustomers.bind(null, archived), {});
  const [values, setValues] = useState<Partial<Record<(typeof filters)[number][0], string>>>({});

  const matches = state.matches ?? initialCustomers;
  const more = state.matches ? state.more : initialMore;
  const content = (
    <>
      <form action={action}>
        <fieldset className={searchStyles.fields} disabled={pending}>
          <legend>Kundfilter</legend>
          {filters.map(([name, label]) => (
            <label key={name}>
              {label}
              <input name={name} maxLength={200} value={values[name] ?? ""}
                onChange={(event) => setValues({ ...values, [name]: event.target.value })} />
            </label>
          ))}
          {onSelect
            ? <Button type="submit" disabled={pending}>{pending ? "Söker…" : "Sök kund"}</Button>
            : <button type="submit">{pending ? "Söker…" : "Sök kund"}</button>}
        </fieldset>
      </form>
      {state.error && <p role="alert" className={onSelect ? styles.error : undefined}>{state.error}</p>}
      {matches && matches.length === 0 && (
        <p role="status">{state.matches ? "Inga kunder matchar sökningen." : "Inga kunder finns registrerade ännu."}</p>
      )}
      {matches && matches.length > 0 && (
        <ul className={styles.customerMatches}>
          {matches.map((customer) => {
            const summary = <>
              <strong>{customer.name}</strong>
              <span>{customer.type === "COMPANY" ? "Företag" : "Privatperson"}</span>
              {customer.phone && <span>{customer.phone}</span>}
              {customer.email && <span>{customer.email}</span>}
              {customerAddress(customer) && <span>{customerAddress(customer)}</span>}
              <CustomerWarning note={customer.bookingWarning} />
              {customer.organizationNumber && <span>Org.nr {customer.organizationNumber}</span>}
            </>;
            return (
              <li key={customer.id}>
                {onSelect ? (
                  <button type="button" onClick={() => onSelect(customer)}>{summary}</button>
                ) : (
                  <article>
                    {summary}
                    <Link href={`/customers/${customer.id}`} aria-label={`Redigera ${customer.name}`}>Redigera</Link>
                  </article>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {more && <p role="status">De första 25 träffarna visas. Lägg till fler filter för att begränsa sökningen.</p>}
    </>
  );

  return onSelect ? (
    <details className={styles.customerSearch}>
      <summary>Sök befintlig kund</summary>
      {content}
    </details>
  ) : content;
}
