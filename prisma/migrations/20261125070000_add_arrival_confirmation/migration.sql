ALTER TABLE "VehicleArrival"
  ADD COLUMN "confirmationHash" TEXT,
  ADD COLUMN "confirmationExpiresAt" TIMESTAMPTZ(3),
  ADD COLUMN "customerConfirmedAt" TIMESTAMPTZ(3),
  ADD CONSTRAINT "VehicleArrival_confirmation_state" CHECK (
    ("confirmationHash" IS NULL) = ("confirmationExpiresAt" IS NULL)
    AND ("customerConfirmedAt" IS NULL OR "confirmationHash" IS NULL)
  );
CREATE UNIQUE INDEX "VehicleArrival_confirmationHash_key" ON "VehicleArrival"("confirmationHash");
