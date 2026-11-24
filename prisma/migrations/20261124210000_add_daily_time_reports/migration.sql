CREATE TABLE "DailyTimeReport" (
  "userId" TEXT NOT NULL,
  "day" DATE NOT NULL,
  "workedMinutes" INTEGER NOT NULL CHECK ("workedMinutes" BETWEEN 0 AND 1440),
  "notes" TEXT NOT NULL DEFAULT '',
  "approvedAt" TIMESTAMPTZ(3),
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  PRIMARY KEY ("userId", "day"),
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
