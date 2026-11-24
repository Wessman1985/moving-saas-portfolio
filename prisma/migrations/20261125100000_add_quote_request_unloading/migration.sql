ALTER TABLE "QuoteRequest"
  ADD COLUMN "unloadingStairCount" INTEGER,
  ADD COLUMN "unloadingElevatorType" "ElevatorType",
  ADD COLUMN "unloadingHasBasement" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "unloadingHasAttic" BOOLEAN NOT NULL DEFAULT false;
