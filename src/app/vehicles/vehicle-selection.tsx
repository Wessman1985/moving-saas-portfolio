"use client";

import { useEffect, useState } from "react";
import type { VehicleType } from "../../generated/prisma/enums";
import { vehicleCategory } from "../../lib/vehicle-type";
import { formatDuration } from "../../lib/duration";
import { dailyLimitHours } from "../jobs/booking-limit";
import { getVehicleAvailability } from "./availability-action";

export type VehicleOption = { id: string; name: string; registrationNumber: string; type?: VehicleType | null; grossWeightKg?: number | null };

export function VehicleSelection({ vehicles, vehicleId, hasTrailer, fieldClassName, checkboxClassName, onChange, errorId, availability }: {
  vehicles: VehicleOption[];
  vehicleId?: string | null;
  hasTrailer?: boolean;
  fieldClassName?: string;
  checkboxClassName?: string;
  onChange?: () => void;
  errorId?: string;
  availability?: { jobId: string; loading: string; unloading?: string; version?: string };
}) {
  const [vehicleDraft, setVehicle] = useState<string>();
  const [trailerDraft, setTrailer] = useState<boolean>();
  const selected = vehicleDraft ?? vehicleId ?? "";
  const trailer = trailerDraft ?? hasTrailer ?? false;
  const jobId = availability?.jobId;
  const loading = availability?.loading ?? "";
  const unloading = availability?.unloading ?? "";
  const version = availability?.version;
  const requestKey = JSON.stringify([jobId, loading, unloading, version]);
  const [capacity, setCapacity] = useState<{ key: string; result: Awaited<ReturnType<typeof getVehicleAvailability>> }>();
  const result = capacity?.key === requestKey ? capacity.result : undefined;
  const requestedDays = [...new Set([loading, unloading].filter(Boolean))];

  useEffect(() => {
    if (!jobId || (!loading && !unloading)) return;
    let current = true;
    getVehicleAvailability(jobId, [...new Set([loading, unloading].filter(Boolean))]).then(
      result => { if (current) setCapacity({ key: requestKey, result }); },
      () => { if (current) setCapacity({ key: requestKey, result: { error: "Kvarvarande tid kunde inte hämtas." } }); },
    );
    return () => { current = false; };
  }, [jobId, loading, unloading, requestKey]);

  function capacityText(id: string) {
    if (!result?.vehicles) return "";
    return requestedDays.map((day, index) => {
      const value = result.vehicles?.[id]?.find(item => item.day === day);
      const label = requestedDays.length > 1 ? (index === 0 ? "Lastning: " : "Lossning: ") : "";
      if (value?.minutes === null) return `${label}okänd tid`;
      const minutes = value?.minutes ?? dailyLimitHours * 60;
      return `${label}${value?.incomplete && minutes > 0 ? "högst " : ""}${formatDuration(minutes)} kvar`;
    }).join(" · ");
  }

  return (
    <>
      <label className={fieldClassName}>
        Fordon
        <select name="vehicleId" value={selected} aria-invalid={Boolean(errorId)} aria-describedby={errorId} onChange={(event) => {
          setVehicle(event.target.value);
          onChange?.();
        }}>
          <option value="">Inget fordon valt</option>
          {vehicles.map(({ id, registrationNumber, name, type, grossWeightKg }) => {
            const category = vehicleCategory(type, grossWeightKg);
            const time = capacityText(id);
            return <option key={id} value={id}>{registrationNumber} · {name}{category && ` · ${category.licence}`}{time && ` · ${time}`}</option>;
          })}
        </select>
      </label>
      {availability && vehicles.length > 0 && (
        <p role="status">
          {!requestedDays.length ? "Välj datum för att se kvarvarande tid per fordon."
            : result?.error ?? (result?.vehicles
              ? <>{selected && <><strong>{capacityText(selected)}</strong><br /></>}
                  Tiden gäller före uppdraget du planerar. Överlappning och körtid för uppdraget kontrolleras vid bokning.</>
              : "Hämtar kvarvarande tid…")}
        </p>
      )}
      <label className={checkboxClassName}>
        <input type="checkbox" name="hasTrailer" value="yes" checked={Boolean(selected) && trailer}
          disabled={!selected} onChange={(event) => {
            setTrailer(event.target.checked);
            onChange?.();
          }} />
        Kör med släp
      </label>
    </>
  );
}
