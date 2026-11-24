ALTER TABLE "Job"
  ADD COLUMN "unloadingStairCount" INTEGER,
  ADD COLUMN "unloadingElevatorType" "ElevatorType",
  ADD COLUMN "unloadingHasBasement" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "unloadingHasAttic" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Job" ADD CONSTRAINT "Job_unloading_conditions_check" CHECK ("unloadingStairCount" >= 0);
