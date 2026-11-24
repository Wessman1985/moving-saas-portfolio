"use client";

import { Button } from "../../../components/ui/button";

import Link from "next/link";
import { VehicleSelection, type VehicleOption } from "../../vehicles/vehicle-selection";
import { useActionState, useState } from "react";
import { maxEstimatedMinutes, splitDuration } from "../../../lib/duration";
import { DurationFields } from "../duration-fields";
import { dailyLimitHours } from "../booking-limit";
import { updateMoveDate } from "./move-date-action";
import styles from "./job.module.css";

export function MoveDateForm({
  id, currentLoading = "", currentUnloading = "", loadingClock = "", unloadingClock = "", version, loadingMinutes, unloadingMinutes, vehicles = [], travel, previousAddresses, automaticRouting,
}: {
  id: string;
  currentLoading: string;
  currentUnloading: string;
  loadingClock: string;
  unloadingClock: string;
  version: string;
  loadingMinutes: number | null;
  unloadingMinutes: number | null;
  vehicles: VehicleOption[];
  travel: {
    vehicleId: string | null;
    hasTrailer: boolean;
    loadingTravelFrom: string | null;
    loadingTravelMinutes: number | null;
    unloadingTravelFrom: string | null;
    unloadingTravelMinutes: number | null;
  };
  previousAddresses: { loading: string | null; unloading: string | null } | null;
  automaticRouting: boolean;
}) {
  const [loadingDraft, setLoading] = useState<string>();
  const [unloadingDraft, setUnloading] = useState<string>();
  const [loadingTimeDraft, setLoadingTime] = useState<string>();
  const [unloadingTimeDraft, setUnloadingTime] = useState<string>();
  const [loadingFromDraft, setLoadingFrom] = useState<string>();
  const [unloadingFromDraft, setUnloadingFrom] = useState<string>();
  const [loadingTravelDraft, setLoadingTravel] = useState<string>();
  const [unloadingTravelDraft, setUnloadingTravel] = useState<string>();
  const loadingFrom = loadingFromDraft ?? travel?.loadingTravelFrom ?? "";
  const unloadingFrom = unloadingFromDraft ?? travel?.unloadingTravelFrom ?? "";
  const loading = loadingDraft ?? currentLoading;
  const unloading = unloadingDraft ?? currentUnloading;
  const [state, action, pending] = useActionState(
    updateMoveDate.bind(null, id, version), {},
  );
  const [dismissedVersion, dismissConfirmation] = useState<string>();
  const saved = state.saved && (!version || state.saved.version >= version) ? state.saved : undefined;
  const savedVehicle = saved ?? travel;
  const showConfirmation = saved && saved.version !== dismissedVersion;
  const split = Boolean(loading && unloading && loading !== unloading);
  const loadingTime = loadingMinutes == null ? null : splitDuration(loadingMinutes);
  const unloadingTime = unloadingMinutes == null ? null : splitDuration(unloadingMinutes);
  const errors = state.fieldErrors;
  const errorProps = (field: string) => ({
    "aria-invalid": Boolean(errors?.[field]),
    "aria-describedby": errors?.[field] ? `planning-${field}-error` : undefined,
  });
  const errorText = (field: string) => errors?.[field] && (
    <span id={`planning-${field}-error`} className={styles.planningMessage} role="alert">{errors[field]}</span>
  );

  return (
    <form action={action} className={`${styles.workForm} ${styles.planningForm}`}>
      <fieldset disabled={pending}>
        <legend>Planering</legend>
        <label className={styles.field}>
          Lastningsdatum
          <input type="date" name="loadingDate" min="0001-01-01" max="9999-12-31"
            value={loading} onChange={(event) => setLoading(event.target.value)} {...errorProps("dates.loadingDate")} />
          {errorText("dates.loadingDate")}
        </label>
        <label className={styles.field}>
          Klockslag för lastning
          <input type="time" name="loadingTime" required={Boolean(loading)} value={loadingTimeDraft ?? loadingClock}
            onChange={(event) => setLoadingTime(event.target.value)} {...errorProps("dates.loadingTime")} />
          {errorText("dates.loadingTime")}
        </label>
        <label className={styles.field}>
          Lossningsdatum
          <input type="date" name="unloadingDate" min={loading || "0001-01-01"} max="9999-12-31"
            value={unloading} onChange={(event) => setUnloading(event.target.value)} {...errorProps("dates.unloadingDate")} />
          {errorText("dates.unloadingDate")}
        </label>
        <label className={styles.field}>
          Klockslag för lossning{split ? "" : " (valfritt)"}
          <input type="time" name="unloadingTime" required={split} value={unloadingTimeDraft ?? unloadingClock}
            onChange={(event) => setUnloadingTime(event.target.value)} {...errorProps("dates.unloadingTime")} />
          {errorText("dates.unloadingTime")}
        </label>
        <DurationFields prefix="loading" label={split ? "Planerad tid på lastningsdagen" : "Planerad tid"}
          maxMinutes={maxEstimatedMinutes} initialHours={loadingTime?.hours.toString()}
          initialMinutes={loadingTime?.minutes.toString()} error={errors?.loadingDuration} />
        <DurationFields prefix="unloading" label={split ? "Planerad tid på lossningsdagen" : "Extra tid för lossning (valfritt)"}
          maxMinutes={maxEstimatedMinutes} initialHours={unloadingTime?.hours.toString()}
          initialMinutes={unloadingTime?.minutes.toString()} error={errors?.unloadingDuration} />
        <p>Högst {dailyLimitHours} timmar kan bokas per fordon och dag. Ange tid för varje dag om datumen skiljer sig.</p>
      </fieldset>
      <fieldset disabled={pending}>
        <legend>Fordon och körtid mellan uppdrag</legend>
        <VehicleSelection key={`${saved?.version ?? version}:${savedVehicle?.vehicleId ?? "none"}`}
          vehicles={vehicles} vehicleId={savedVehicle?.vehicleId} hasTrailer={savedVehicle?.hasTrailer}
          fieldClassName={styles.field} checkboxClassName={styles.check}
          availability={{ jobId: id, loading, unloading, version: saved?.version ?? version }}
          errorId={errorProps("vehicleId")["aria-describedby"]}
          onChange={() => dismissConfirmation(saved?.version)} />
        {errorText("vehicleId")}
        <Link href="/vehicles" target="_blank" rel="noopener noreferrer">Hantera fordon (ny flik)</Link>
        {!automaticRouting && <p>Automatisk körtid kräver en HERE-nyckel. Du kan ange körtiden manuellt.</p>}
        <details open={Object.keys(errors ?? {}).some(field => field.includes("Travel.")) || undefined}>
          <summary>Manuell körtid</summary>
          <p>Välj den föregående slutadressen eller skriv in den, ange körtiden och klicka på Spara planering.</p>
          <label className={styles.field}>
            Föregående slutadress före lastning
            <input name="loadingTravelFrom" maxLength={200} value={loadingFrom}
              onChange={(event) => setLoadingFrom(event.target.value)} {...errorProps("loadingTravel.from")} />
            {errorText("loadingTravel.from")}
          </label>
          {previousAddresses?.loading && loadingFrom !== previousAddresses.loading && (
            <div className={styles.actions}><Button type="button" variant="outline" className="max-w-full whitespace-normal text-left"
              onClick={() => setLoadingFrom(previousAddresses.loading ?? "")}>
              Använd {previousAddresses.loading}
            </Button></div>
          )}
          <label className={styles.field}>
            Körtid till lastning i minuter
            <input name="loadingTravelMinutes" type="number" min="0" max="780" step="1"
              value={loadingTravelDraft ?? travel?.loadingTravelMinutes ?? ""}
              onChange={event => setLoadingTravel(event.target.value)} {...errorProps("loadingTravel.minutes")} />
            {errorText("loadingTravel.minutes")}
          </label>
          <label className={styles.field}>
            Föregående slutadress före lossning en annan dag
            <input name="unloadingTravelFrom" maxLength={200} value={unloadingFrom}
              onChange={(event) => setUnloadingFrom(event.target.value)} {...errorProps("unloadingTravel.from")} />
            {errorText("unloadingTravel.from")}
          </label>
          {previousAddresses?.unloading && unloadingFrom !== previousAddresses.unloading && (
            <div className={styles.actions}><Button type="button" variant="outline" className="max-w-full whitespace-normal text-left"
              onClick={() => setUnloadingFrom(previousAddresses.unloading ?? "")}>
              Använd {previousAddresses.unloading}
            </Button></div>
          )}
          <label className={styles.field}>
            Körtid till lossning i minuter
            <input name="unloadingTravelMinutes" type="number" min="0" max="780" step="1"
              value={unloadingTravelDraft ?? travel?.unloadingTravelMinutes ?? ""}
              onChange={event => setUnloadingTravel(event.target.value)} {...errorProps("unloadingTravel.minutes")} />
            {errorText("unloadingTravel.minutes")}
          </label>
        </details>
      </fieldset>
      <div className={styles.actions}>
        <Button type="submit" disabled={pending}>
          {pending ? "Sparar…" : "Spara planering"}
        </Button>
      </div>
      {showConfirmation && (
        <p role="status">{saved.vehicleName ? `Planeringen sparades med ${saved.vehicleName}.` : "Planeringen sparades."}</p>
      )}
      {state.error && <p className={styles.planningMessage} role="alert">{state.error}</p>}
    </form>
  );
}
