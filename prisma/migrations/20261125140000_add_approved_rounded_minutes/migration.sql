ALTER TABLE "DailyTimeReport" ADD COLUMN "approvedRoundedMinutes" INTEGER;
ALTER TABLE "DailyTimeReport" ADD CONSTRAINT "DailyTimeReport_approved_rounded_minutes_check"
  CHECK ("approvedRoundedMinutes" IS NULL OR (
    "approvedAt" IS NOT NULL AND "approvedRoundedMinutes" BETWEEN 0 AND 1440
    AND "approvedRoundedMinutes" = (("workedMinutes" + 29) / 30) * 30
  ));
