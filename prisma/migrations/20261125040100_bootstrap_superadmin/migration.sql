UPDATE "user"
SET "role" = 'superadmin', "temporaryRole" = NULL, "temporaryRoleUntil" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = (
  SELECT "id" FROM "user"
  WHERE "role" = 'admin' AND "archivedAt" IS NULL
  ORDER BY "createdAt", "id"
  LIMIT 1
)
AND NOT EXISTS (SELECT 1 FROM "user" WHERE "role" = 'superadmin' AND "archivedAt" IS NULL);
