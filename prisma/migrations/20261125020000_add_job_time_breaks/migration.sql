ALTER TABLE "JobTimeReport"
  ADD COLUMN "breakMinutes" INTEGER NOT NULL DEFAULT 0
  CHECK ("breakMinutes" >= 0 AND "breakMinutes"::bigint + "workedMinutes" <= 2147483647);
