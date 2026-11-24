ALTER TABLE "Job" ADD COLUMN "unloadingAt" TIMESTAMPTZ(3);

CREATE INDEX "Job_unloadingAt_idx" ON "Job"("unloadingAt");

ALTER TABLE "Job" ADD CONSTRAINT "Job_move_dates_check" CHECK (
  ("scheduledAt" AT TIME ZONE 'Europe/Stockholm')::date
  <= ("unloadingAt" AT TIME ZONE 'Europe/Stockholm')::date
);
