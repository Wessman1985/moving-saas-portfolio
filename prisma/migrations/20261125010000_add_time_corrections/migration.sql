ALTER TABLE "DailyTimeReport"
  ADD COLUMN "correctionReason" TEXT,
  ADD COLUMN "correctedMinutes" INTEGER CHECK ("correctedMinutes" BETWEEN 0 AND 1440),
  ADD COLUMN "correctionAcceptedAt" TIMESTAMPTZ(3),
  ADD CONSTRAINT "DailyTimeReport_correction_state"
  CHECK (
    ("correctionReason" IS NULL AND "correctedMinutes" IS NULL AND "correctionAcceptedAt" IS NULL)
    OR ("correctionReason" IS NOT NULL AND "correctedMinutes" IS NOT NULL AND NOT "isDraft"
        AND ("approvedAt" IS NULL OR "correctionAcceptedAt" IS NOT NULL))
  );
