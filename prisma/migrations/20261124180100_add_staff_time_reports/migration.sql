ALTER TABLE "Job" ADD COLUMN "completedAt" TIMESTAMPTZ(3);

ALTER TABLE "Job" DROP CONSTRAINT "Job_approval_check";
ALTER TABLE "Job" ADD CONSTRAINT "Job_approval_check" CHECK (
  ("status" IN ('QUOTE', 'WORK_ORDER', 'COMPLETED') AND "approvedAt" IS NULL AND "approvedByName" IS NULL)
  OR ("status" IN ('APPROVED', 'INVOICE_READY') AND "approvedAt" IS NOT NULL
      AND "approvedByName" IS NOT NULL AND btrim("approvedByName") <> ''
      AND ("pricingType" = 'FIXED' OR "actualMinutes" IS NOT NULL))
);

ALTER TABLE "Job" ADD CONSTRAINT "Job_completion_check" CHECK (
  ("status" <> 'COMPLETED' OR "completedAt" IS NOT NULL)
  AND ("status" NOT IN ('QUOTE', 'WORK_ORDER') OR "completedAt" IS NULL)
);

CREATE TABLE "JobTimeReport" (
  "jobId" UUID NOT NULL,
  "userId" TEXT NOT NULL,
  "workedMinutes" INTEGER NOT NULL,
  "signedAt" TIMESTAMPTZ(3),
  CONSTRAINT "JobTimeReport_pkey" PRIMARY KEY ("jobId", "userId"),
  CONSTRAINT "JobTimeReport_minutes_check" CHECK ("workedMinutes" >= 0),
  CONSTRAINT "JobTimeReport_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "JobTimeReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "JobTimeReport_userId_idx" ON "JobTimeReport"("userId");
