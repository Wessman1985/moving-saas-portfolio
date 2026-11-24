ALTER TABLE "Job"
  ADD COLUMN "loadingClock" VARCHAR(5),
  ADD COLUMN "unloadingClock" VARCHAR(5);

ALTER TABLE "Job" ADD CONSTRAINT "Job_move_clock_check" CHECK (
  ("loadingClock" IS NULL OR (
    "scheduledAt" IS NOT NULL AND "loadingClock" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  ))
  AND ("unloadingClock" IS NULL OR (
    "unloadingAt" IS NOT NULL AND "unloadingClock" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  ))
  AND (
    ("scheduledAt" AT TIME ZONE 'Europe/Stockholm')::date
      <> ("unloadingAt" AT TIME ZONE 'Europe/Stockholm')::date
    OR "loadingClock" <= "unloadingClock"
  )
);
