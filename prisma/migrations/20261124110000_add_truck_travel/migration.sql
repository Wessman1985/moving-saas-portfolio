ALTER TABLE "Vehicle"
  ADD COLUMN "heightCm" INTEGER,
  ADD COLUMN "grossWeightKg" INTEGER;

ALTER TABLE "Job"
  ADD COLUMN "hasTrailer" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "loadingTravelFrom" TEXT,
  ADD COLUMN "loadingTravelMinutes" INTEGER,
  ADD COLUMN "unloadingTravelFrom" TEXT,
  ADD COLUMN "unloadingTravelMinutes" INTEGER;

ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_routing_dimensions_check" CHECK (
  "heightCm" > 0 AND "grossWeightKg" > 0
);

ALTER TABLE "Job" ADD CONSTRAINT "Job_travel_override_check" CHECK (
  ("loadingTravelFrom" IS NULL) = ("loadingTravelMinutes" IS NULL)
  AND ("unloadingTravelFrom" IS NULL) = ("unloadingTravelMinutes" IS NULL)
  AND "loadingTravelMinutes" BETWEEN 0 AND 780
  AND "unloadingTravelMinutes" BETWEEN 0 AND 780
);
