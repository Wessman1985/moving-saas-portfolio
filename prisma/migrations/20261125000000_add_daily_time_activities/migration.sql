CREATE TABLE "DailyTimeActivity" (
  "id" SERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "day" DATE NOT NULL,
  "category" TEXT NOT NULL CHECK ("category" IN ('WORKSHOP', 'INSPECTION', 'TRAINING', 'OTHER')),
  "workedMinutes" INTEGER NOT NULL CHECK ("workedMinutes" BETWEEN 1 AND 1440),
  "notes" TEXT NOT NULL DEFAULT '',
  FOREIGN KEY ("userId", "day") REFERENCES "DailyTimeReport"("userId", "day") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DailyTimeActivity_userId_day_idx" ON "DailyTimeActivity"("userId", "day");
