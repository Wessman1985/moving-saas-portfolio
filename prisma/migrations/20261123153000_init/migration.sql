-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUOTE', 'WORK_ORDER', 'APPROVED', 'INVOICE_READY');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED');

-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('PRIVATE', 'COMPANY');

-- CreateEnum
CREATE TYPE "PricingType" AS ENUM ('FIXED', 'HOURLY');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ(3),
    "refreshTokenExpiresAt" TIMESTAMPTZ(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" UUID NOT NULL,
    "type" "CustomerType" NOT NULL DEFAULT 'PRIVATE',
    "name" TEXT NOT NULL,
    "organizationNumber" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "billingAddress" TEXT,
    "billingPostalCode" TEXT,
    "billingCity" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Job" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "vehicleId" UUID,
    "createdById" TEXT,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "status" "JobStatus" NOT NULL DEFAULT 'QUOTE',
    "quoteStatus" "QuoteStatus" NOT NULL DEFAULT 'DRAFT',
    "quoteSentAt" TIMESTAMPTZ(3),
    "quoteAcceptedAt" TIMESTAMPTZ(3),
    "scheduledAt" TIMESTAMPTZ(3),
    "fromAddress" TEXT NOT NULL,
    "toAddress" TEXT NOT NULL,
    "pricingType" "PricingType" NOT NULL,
    "hourlyRate" DECIMAL(12,2),
    "fixedPrice" DECIMAL(12,2),
    "estimatedMinutes" INTEGER,
    "actualMinutes" INTEGER,
    "laborVatPercent" DECIMAL(5,2) NOT NULL,
    "approvedByName" TEXT,
    "approvedAt" TIMESTAMPTZ(3),
    "invoiceSnapshot" JSONB,
    "invoicePreparedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobItem" (
    "id" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(10,3) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "vatPercent" DECIMAL(5,2) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "JobItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobChecklistItem" (
    "id" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "completedAt" TIMESTAMPTZ(3),
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "JobChecklistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" UUID NOT NULL,
    "registrationNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "account_providerId_accountId_key" ON "account"("providerId", "accountId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE INDEX "Customer_name_idx" ON "Customer"("name");

-- CreateIndex
CREATE INDEX "Job_status_scheduledAt_idx" ON "Job"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "Job_scheduledAt_idx" ON "Job"("scheduledAt");

-- CreateIndex
CREATE INDEX "Job_status_invoicePreparedAt_idx" ON "Job"("status", "invoicePreparedAt");

-- CreateIndex
CREATE INDEX "Job_quoteStatus_idx" ON "Job"("quoteStatus");

-- CreateIndex
CREATE INDEX "Job_customerId_idx" ON "Job"("customerId");

-- CreateIndex
CREATE INDEX "Job_vehicleId_idx" ON "Job"("vehicleId");

-- CreateIndex
CREATE INDEX "Job_createdById_idx" ON "Job"("createdById");

-- CreateIndex
CREATE INDEX "JobItem_jobId_position_idx" ON "JobItem"("jobId", "position");

-- CreateIndex
CREATE INDEX "JobChecklistItem_jobId_position_idx" ON "JobChecklistItem"("jobId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_registrationNumber_key" ON "Vehicle"("registrationNumber");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobItem" ADD CONSTRAINT "JobItem_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobChecklistItem" ADD CONSTRAINT "JobChecklistItem_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Kontroller för uppdragets sparade tillstånd.
ALTER TABLE "Job"
  ADD CONSTRAINT "Job_pricing_check" CHECK (
    ("pricingType" = 'FIXED' AND "fixedPrice" IS NOT NULL AND "fixedPrice" >= 0 AND "hourlyRate" IS NULL)
    OR ("pricingType" = 'HOURLY' AND "hourlyRate" IS NOT NULL AND "hourlyRate" >= 0 AND "fixedPrice" IS NULL)
  ),
  ADD CONSTRAINT "Job_time_and_vat_check" CHECK (
    "estimatedMinutes" >= 0 AND "actualMinutes" >= 0 AND "laborVatPercent" BETWEEN 0 AND 100
  ),
  ADD CONSTRAINT "Job_quote_check" CHECK (
    ("status" = 'QUOTE' AND "quoteStatus" IN ('DRAFT', 'SENT') AND "quoteAcceptedAt" IS NULL
      AND (("quoteStatus" = 'SENT') = ("quoteSentAt" IS NOT NULL)))
    OR ("status" <> 'QUOTE' AND "quoteStatus" = 'ACCEPTED' AND "quoteAcceptedAt" IS NOT NULL)
  ),
  ADD CONSTRAINT "Job_approval_check" CHECK (
    ("status" IN ('QUOTE', 'WORK_ORDER') AND "approvedAt" IS NULL AND "approvedByName" IS NULL)
    OR ("status" IN ('APPROVED', 'INVOICE_READY') AND "approvedAt" IS NOT NULL
      AND "approvedByName" IS NOT NULL AND btrim("approvedByName") <> ''
      AND ("pricingType" = 'FIXED' OR "actualMinutes" IS NOT NULL))
  ),
  ADD CONSTRAINT "Job_invoice_check" CHECK (
    ("status" = 'INVOICE_READY' AND "invoicePreparedAt" IS NOT NULL AND "invoiceSnapshot" IS NOT NULL
      AND jsonb_typeof("invoiceSnapshot") = 'object')
    OR ("status" <> 'INVOICE_READY' AND "invoicePreparedAt" IS NULL AND "invoiceSnapshot" IS NULL)
  );

ALTER TABLE "JobItem"
  ADD CONSTRAINT "JobItem_amounts_check" CHECK (
    "quantity" > 0 AND "unitPrice" >= 0 AND "vatPercent" BETWEEN 0 AND 100
  );
