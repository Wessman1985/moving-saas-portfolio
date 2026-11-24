ALTER TABLE "Job" ADD COLUMN "bookingNumber" SERIAL NOT NULL;
CREATE UNIQUE INDEX "Job_bookingNumber_key" ON "Job"("bookingNumber");
