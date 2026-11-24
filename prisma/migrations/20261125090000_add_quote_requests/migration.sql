CREATE TABLE "QuoteRequest" (
  "id" UUID PRIMARY KEY,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "customerType" "CustomerType" NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "fromStreet" TEXT NOT NULL,
  "fromPostalCode" TEXT NOT NULL,
  "fromCity" TEXT NOT NULL,
  "toStreet" TEXT NOT NULL,
  "toPostalCode" TEXT NOT NULL,
  "toCity" TEXT NOT NULL,
  "desiredDate" DATE,
  "stairCount" INTEGER,
  "elevatorType" "ElevatorType",
  "hasHeavyLifting" BOOLEAN NOT NULL DEFAULT false,
  "notes" TEXT NOT NULL
);
CREATE INDEX "QuoteRequest_email_createdAt_idx" ON "QuoteRequest"("email", "createdAt");
ALTER TABLE "Job" ADD COLUMN "quoteRequestId" UUID;
CREATE UNIQUE INDEX "Job_quoteRequestId_key" ON "Job"("quoteRequestId");
ALTER TABLE "Job" ADD CONSTRAINT "Job_quoteRequestId_fkey"
  FOREIGN KEY ("quoteRequestId") REFERENCES "QuoteRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
