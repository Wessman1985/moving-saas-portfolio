ALTER TABLE "DailyTimeReport"
  ADD COLUMN "isDraft" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "DailyTimeReport_draft_not_approved"
    CHECK (NOT "isDraft" OR "approvedAt" IS NULL);

WITH draft_jobs AS (
  SELECT r."userId", r."workedMinutes",
    (j."scheduledAt" AT TIME ZONE 'Europe/Stockholm')::date AS loading,
    (j."unloadingAt" AT TIME ZONE 'Europe/Stockholm')::date AS unloading
  FROM "JobTimeReport" r
  JOIN "Job" j ON j."id" = r."jobId"
  WHERE r."isDraft" AND r."signedAt" IS NULL AND j."completedAt" IS NOT NULL
)
INSERT INTO "DailyTimeReport" ("userId", "day", "workedMinutes", "isDraft", "updatedAt")
SELECT "userId", COALESCE(loading, unloading), SUM("workedMinutes")::integer, true, CURRENT_TIMESTAMP
FROM draft_jobs
WHERE COALESCE(loading, unloading) IS NOT NULL
  AND (loading IS NULL OR unloading IS NULL OR loading = unloading)
GROUP BY "userId", COALESCE(loading, unloading)
HAVING SUM("workedMinutes") BETWEEN 0 AND 1440
ON CONFLICT ("userId", "day") DO NOTHING;
