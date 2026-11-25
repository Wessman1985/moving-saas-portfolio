"use client";

import { useActionState, useState } from "react";
import { Button } from "../../components/ui/button";
import { moveAddressFields, moveAddressGroups } from "../jobs/new/move-addresses";
import { elevatorLabels } from "../jobs/move-conditions";
import styles from "../jobs/new/quote.module.css";
import { submitQuoteRequest } from "./actions";
import "../ui.css";

export function RequestForm() {
  const [state, action, pending] = useActionState(submitQuoteRequest, {});
  const [customerType, setCustomerType] = useState("PRIVATE");
  const [organizationError, setOrganizationError] = useState(false);
  return (
    <form action={action} className={`${styles.form} ${styles.editorForm}`}>
      <div hidden><label>Webbplats<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <fieldset disabled={pending}>
        <legend>Kontaktuppgifter</legend>
        <label>Kundtyp<select name="customerType" value={customerType} onChange={event => {
          setCustomerType(event.target.value);
          setOrganizationError(false);
        }}>
          <option value="PRIVATE">Privatperson</option><option value="COMPANY">Företag</option>
        </select></label>
        <label>Namn eller företagsnamn<input name="name" required maxLength={200} /></label>
        {customerType === "COMPANY" && (
          <div className="grid gap-1.5">
            <label htmlFor="request-organization-number">Organisationsnummer</label>
            <input id="request-organization-number" name="organizationNumber" required maxLength={40}
              aria-invalid={organizationError || undefined}
              aria-describedby={organizationError ? "request-organization-error" : undefined}
              onInvalid={() => setOrganizationError(true)}
              onChange={event => { if (event.target.value.trim()) setOrganizationError(false); }} />
            {organizationError && <p id="request-organization-error" className={styles.error} role="alert">
              Ange företagets organisationsnummer.
            </p>}
          </div>
        )}
        <label>E-post<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>Telefonnummer<input name="phone" type="tel" autoComplete="tel" required maxLength={40} /></label>
      </fieldset>
      {moveAddressGroups.map(({ label, fields, phase }) => (
        <fieldset key={label} disabled={pending}>
          <legend>{label}</legend>
          {moveAddressFields.filter(({ name }) => fields.some(field => field === name)).map(({ name, label, maxLength }) => (
            <label key={name}>{label}<input name={name} maxLength={maxLength} required /></label>
          ))}
            <label>Antal trappor<input name={phase === "unloading" ? "unloadingStairCount" : "stairCount"} type="number" min={0} max={999} /></label>
            <label>Hiss<select name={phase === "unloading" ? "unloadingElevatorType" : "elevatorType"}><option value="">Ange om du vet</option>
              {Object.entries(elevatorLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label className={styles.checkbox}><input name={phase === "unloading" ? "unloadingHasBasement" : "hasBasement"} type="checkbox" value="yes" />Källare</label>
            <label className={styles.checkbox}><input name={phase === "unloading" ? "unloadingHasAttic" : "hasAttic"} type="checkbox" value="yes" />Vind</label>
        </fieldset>
      ))}
      <fieldset disabled={pending}>
        <legend>Om flytten</legend>
        <label>Önskat flyttdatum<input name="desiredDate" type="date" /></label>
        <label className={styles.checkbox}><input name="hasHeavyLifting" type="checkbox" value="yes" />Tunga lyft</label>
        <label>Övrig information<textarea name="notes" rows={4} maxLength={2000} /></label>
      </fieldset>
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Skickar…" : "Skicka offertförfrågan"}</Button>
    </form>
  );
}
