CREATE TYPE "ElevatorType" AS ENUM ('NONE', 'SMALL', 'MEDIUM', 'LARGE', 'FREIGHT');

ALTER TABLE "Job"
  ADD COLUMN "areaSquareMeters" DECIMAL(8, 2),
  ADD COLUMN "stairCount" INTEGER,
  ADD COLUMN "elevatorType" "ElevatorType",
  ADD COLUMN "hasBasement" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "hasAttic" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "hasHeavyLifting" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Job" ADD CONSTRAINT "Job_move_conditions_check" CHECK (
  "areaSquareMeters" > 0 AND "stairCount" >= 0
);
