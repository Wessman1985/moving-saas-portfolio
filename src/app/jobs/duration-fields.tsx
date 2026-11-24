"use client";

import { useState } from "react";
import styles from "./duration-fields.module.css";

export function DurationFields({
  prefix, label, maxMinutes, disabled, initialHours = "", initialMinutes = "", error,
}: {
  prefix: "estimated" | "actual" | "loading" | "unloading" | "break";
  label: string;
  maxMinutes: number;
  disabled?: boolean;
  initialHours?: string;
  initialMinutes?: string;
  error?: string;
}) {
  const [hours, setHours] = useState<string>();
  const [minutes, setMinutes] = useState<string>();
  const errorId = `${prefix}-duration-error`;

  return (
    <fieldset className={styles.duration} disabled={disabled} aria-describedby={error ? errorId : undefined}>
      <legend>{label}</legend>
      <div className={styles.fields}>
        <label>
          Timmar
          <input name={`${prefix}Hours`} type="number" inputMode="numeric"
            min="0" max={Math.floor(maxMinutes / 60)} step="1"
            value={hours ?? initialHours} onChange={(event) => setHours(event.target.value)}
            aria-invalid={Boolean(error)} />
        </label>
        <label>
          Minuter
          <input name={`${prefix}Minutes`} type="number" inputMode="numeric" min="0" max="59" step="1"
            value={minutes ?? initialMinutes} onChange={(event) => setMinutes(event.target.value)}
            aria-invalid={Boolean(error)} />
        </label>
      </div>
      {error && <p id={errorId} role="alert">{error}</p>}
    </fieldset>
  );
}
