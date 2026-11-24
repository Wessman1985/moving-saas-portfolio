ALTER TABLE "Customer" ADD COLUMN "archivedAt" TIMESTAMPTZ(3), ADD COLUMN "bookingWarning" TEXT;
CREATE INDEX "Customer_archivedAt_name_idx" ON "Customer"("archivedAt", "name");
