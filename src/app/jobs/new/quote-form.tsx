"use client";

import { VehicleSelection, type VehicleOption } from "../../vehicles/vehicle-selection";
import { useActionState, useState } from "react";
import { Button } from "../../../components/ui/button";
import { maxEstimatedMinutes } from "../../../lib/duration";
import { DurationFields } from "../duration-fields";
import { PaymentOptions } from "../payment-method";
import { CustomerFields } from "../customer-fields";
import type { CustomerValues } from "../customer-details";
import { elevatorLabels, moveConditionChecks, unloadingConditionChecks } from "../move-conditions";
import { CustomerWarning } from "../customer-warning";
import { CustomerSearch } from "./customer-search";
import type { CustomerMatch } from "./customer-search-action";
import { createQuote, type QuoteFormState } from "./actions";
import { moveAddressFields, moveAddressGroups } from "./move-addresses";
import styles from "./quote.module.css";
import "../../ui.css";

function ConditionFields({ unloading, state }: { unloading: boolean; state: QuoteFormState }) {
  const stairs = unloading ? "unloadingStairCount" : "stairCount";
  const elevator = unloading ? "unloadingElevatorType" : "elevatorType";
  const checks = unloading ? unloadingConditionChecks : moveConditionChecks;

  return (
    <fieldset>
      <legend>{unloading ? "Förutsättningar vid lossning" : "Förutsättningar vid lastning"}</legend>
      {!unloading && (
        <label>
          Kvadratmeter
          <input name="areaSquareMeters" inputMode="decimal" maxLength={9}
            defaultValue={state.values?.areaSquareMeters} aria-invalid={Boolean(state.errors?.areaSquareMeters)}
            aria-describedby={state.errors?.areaSquareMeters ? "area-error" : undefined} />
          {state.errors?.areaSquareMeters && <span id="area-error" className={styles.error}>{state.errors.areaSquareMeters}</span>}
        </label>
      )}
      <label>
        Antal trappor
        <input name={stairs} type="number" min="0" max="999999" step="1"
          defaultValue={state.values?.[stairs]} aria-invalid={Boolean(state.errors?.[stairs])}
          aria-describedby={state.errors?.[stairs] ? `${stairs}-error` : undefined} />
        {state.errors?.[stairs] && <span id={`${stairs}-error`} className={styles.error}>{state.errors[stairs]}</span>}
      </label>
      <label>
        Hiss
        <select name={elevator} defaultValue={state.values?.[elevator] ?? ""}
          aria-invalid={Boolean(state.errors?.[elevator])}
          aria-describedby={state.errors?.[elevator] ? `${elevator}-error` : undefined}>
          <option value="">Välj hisstyp</option>
          {Object.entries(elevatorLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        {state.errors?.[elevator] && <span id={`${elevator}-error`} className={styles.error}>{state.errors[elevator]}</span>}
      </label>
      {checks.map(([name, label]) => (
        <label key={name} className={styles.checkbox}>
          <input name={name} type="checkbox" value="yes" defaultChecked={state.values?.[name] === "yes"} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

export function QuoteForm({ vehicles, initial, requestId }: {
  vehicles: VehicleOption[]; initial?: QuoteFormState; requestId?: string;
}) {
  const [state, action, pending] = useActionState(createQuote, initial ?? {});
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerMatch | null>(null);
  const [loadingAddress, setLoadingAddress] = useState<Partial<Record<(typeof moveAddressGroups)[0]["fields"][number], string>>>({});
  const [billingAddress, setBillingAddress] = useState<CustomerValues>({});
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [pricingType, setPricingType] = useState("HOURLY");
  const [loadingDraft, setLoading] = useState<string>();
  const [unloadingDraft, setUnloading] = useState<string>();
  const loading = loadingDraft ?? state.values?.loadingDate ?? "";
  const unloading = unloadingDraft ?? state.values?.unloadingDate ?? "";
  const split = Boolean(loading && unloading && loading !== unloading);
  const hourly = pricingType === "HOURLY";
  const fromStreet = loadingAddress.fromStreet ?? state.values?.fromStreet ?? "";
  const fromPostalCode = loadingAddress.fromPostalCode ?? state.values?.fromPostalCode ?? "";
  const fromCity = loadingAddress.fromCity ?? state.values?.fromCity ?? "";

  function copyLoadingAddress() {
    setBillingAddress({ billingAddress: fromStreet.trim(), billingPostalCode: fromPostalCode.trim(), billingCity: fromCity.trim() });
    setCopiedAddress(true);
  }

  function selectCustomer(customer: CustomerMatch) {
    setSelectedCustomer(customer);
    setLoadingAddress({
      fromStreet: requestId ? loadingAddress.fromStreet ?? state.values?.fromStreet ?? "" : customer.billingAddress ?? "",
      fromPostalCode: requestId ? loadingAddress.fromPostalCode ?? state.values?.fromPostalCode ?? "" : customer.billingPostalCode ?? "",
      fromCity: requestId ? loadingAddress.fromCity ?? state.values?.fromCity ?? "" : customer.billingCity ?? "",
    });
  }

  return (
    <>
      {!selectedCustomer && <CustomerSearch onSelect={selectCustomer} />}
      <form action={action} className={`${styles.form} ${styles.editorForm}`}>
        {requestId && <input type="hidden" name="quoteRequestId" value={requestId} />}
        {selectedCustomer ? (
          <div key={selectedCustomer.id}>
            <input type="hidden" name="existingCustomerId" value={selectedCustomer.id} />
            <CustomerFields disabled={pending} readOnly values={{
              customerType: selectedCustomer.type,
              customerName: selectedCustomer.name,
              phone: selectedCustomer.phone ?? "",
              email: selectedCustomer.email ?? "",
              billingAddress: selectedCustomer.billingAddress ?? "",
              billingPostalCode: selectedCustomer.billingPostalCode ?? "",
              billingCity: selectedCustomer.billingCity ?? "",
              organizationNumber: selectedCustomer.organizationNumber ?? "",
              customerReference: state.customerValues?.customerReference,
            }} />
            <CustomerWarning note={selectedCustomer.bookingWarning} />
            <Button type="button" disabled={pending} onClick={() => setSelectedCustomer(null)}>Byt kund</Button>
          </div>
        ) : <>
          <CustomerFields values={{ ...state.customerValues, ...billingAddress }} disabled={pending}
            onBillingAddressChange={(name, value) => {
              setBillingAddress(address => ({ ...address, [name]: value }));
              setCopiedAddress(false);
            }} />
          <div className={styles.billingAddressAction}>
            <Button type="button" className="max-w-full whitespace-normal text-center" onClick={copyLoadingAddress}
              disabled={pending || !fromStreet.trim() || !fromPostalCode.trim() || !fromCity.trim()}>
              Använd lastningsadressen som fakturaadress
            </Button>
            {copiedAddress ? <p role="status">Lastningsadressen kopierades till kunduppgifterna.</p>
              : (!fromStreet.trim() || !fromPostalCode.trim() || !fromCity.trim()) && (
                <p>Fyll först i gatuadress, postnummer och ort under Flytt från.</p>
              )}
          </div>
        </>}
        <fieldset disabled={pending}>
          <legend>Uppdrag</legend>
          <label>
            Uppdragets namn
            <input name="title" defaultValue={state.values?.title} required maxLength={200}
              aria-invalid={Boolean(state.errors?.title)} aria-describedby={state.errors?.title ? "title-error" : undefined} />
            {state.errors?.title && <span id="title-error" className={styles.error}>{state.errors.title}</span>}
          </label>
          <label>
            Lastningsdatum (valfritt)
            <input name="loadingDate" type="date" min="0001-01-01" max="9999-12-31"
              value={loading} onChange={(event) => setLoading(event.target.value)} />
          </label>
          <label>
            Klockslag för lastning
            <input name="loadingTime" type="time" required={Boolean(loading)} defaultValue={state.values?.loadingTime} />
          </label>
          <label>
            Lossningsdatum (valfritt)
            <input name="unloadingDate" type="date" min="0001-01-01" max="9999-12-31"
              value={unloading} onChange={(event) => setUnloading(event.target.value)} aria-describedby="unloading-date-help" />
          </label>
          <label>
            Klockslag för lossning{split ? "" : " (valfritt)"}
            <input name="unloadingTime" type="time" required={split} defaultValue={state.values?.unloadingTime} />
          </label>
          <p id="unloading-date-help">Lämna lossningsdatum tomt för lossning samma dag som lastningen.</p>
        </fieldset>

        {moveAddressGroups.map(({ phase, label, fields }) => (
          <fieldset disabled={pending} key={label}>
            <legend>{label}</legend>
            {moveAddressFields.filter(({ name }) => fields.some((field) => field === name))
              .map(({ name, label: fieldLabel, maxLength }) => (
                <label key={name}>
                  {fieldLabel}
                  <input name={name} required maxLength={maxLength}
                    {...(name === "fromStreet" || name === "fromPostalCode" || name === "fromCity" ? {
                      value: loadingAddress[name] ?? state.values?.[name] ?? "",
                      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                        const value = event.target.value;
                        setLoadingAddress(address => ({ ...address, [name]: value }));
                      },
                    } : { defaultValue: state.values?.[name] })}
                    aria-invalid={Boolean(state.errors?.[name])}
                    aria-describedby={state.errors?.[name] ? `${name}-error` : undefined} />
                  {state.errors?.[name] && <span id={`${name}-error`} className={styles.error}>{state.errors[name]}</span>}
                </label>
              ))}
            <ConditionFields unloading={phase === "unloading"} state={state} />
          </fieldset>
        ))}

        <fieldset disabled={pending}>
          <legend>Fordon och släp</legend>
          <VehicleSelection vehicles={vehicles} vehicleId={state.values?.vehicleId}
            hasTrailer={state.values?.hasTrailer === "yes"} checkboxClassName={styles.checkbox} />
        </fieldset>

        <fieldset disabled={pending}>
          <legend>Pris</legend>
          <label>
            Prisform
            <select name="pricingType" value={pricingType} onChange={(event) => setPricingType(event.target.value)}
              aria-invalid={Boolean(state.errors?.pricingType)} aria-describedby={state.errors?.pricingType ? "pricing-error" : undefined}>
              <option value="HOURLY">Timpris</option>
              <option value="FIXED">Fastpris</option>
            </select>
            {state.errors?.pricingType && <span id="pricing-error" className={styles.error}>{state.errors.pricingType}</span>}
          </label>
          <label>
            {hourly ? "Timpris (kr/timme exkl. moms)" : "Fastpris (kr exkl. moms)"}
            <input name="price" inputMode="decimal" defaultValue={state.values?.price} required maxLength={13}
              aria-invalid={Boolean(state.errors?.price)} aria-describedby={state.errors?.price ? "price-error" : undefined} />
            {state.errors?.price && <span id="price-error" className={styles.error}>{state.errors.price}</span>}
          </label>
          <DurationFields prefix="estimated" label={hourly ? "Uppskattad tid" : "Uppskattad tid (valfritt)"}
            maxMinutes={maxEstimatedMinutes} initialHours={state.values?.estimatedHours}
            initialMinutes={state.values?.estimatedMinutes} error={state.errors?.duration} />
          {hourly && <p>Debitering per påbörjad halvtimme.</p>}
          <p>Moms 25 %</p>
          <label>Betalningssätt
            <select name="paymentMethod" defaultValue={state.values?.paymentMethod} required
              aria-invalid={Boolean(state.errors?.paymentMethod)}
              aria-describedby={state.errors?.paymentMethod ? "payment-method-error" : undefined}>
              <PaymentOptions />
            </select>
            {state.errors?.paymentMethod && <span id="payment-method-error" className={styles.error}>{state.errors.paymentMethod}</span>}
          </label>
        </fieldset>

        {state.message && <p role="alert" className={styles.error}>{state.message}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Sparar…" : "Spara offert"}</Button>
      </form>
    </>
  );
}
