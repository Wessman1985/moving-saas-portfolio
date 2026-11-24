ALTER TABLE "Job"
  ADD COLUMN "plannedLoadingMinutes" INTEGER,
  ADD COLUMN "plannedUnloadingMinutes" INTEGER;

ALTER TABLE "Job" ADD CONSTRAINT "Job_planned_minutes_check" CHECK (
  "plannedLoadingMinutes" >= 0 AND "plannedUnloadingMinutes" >= 0
);
