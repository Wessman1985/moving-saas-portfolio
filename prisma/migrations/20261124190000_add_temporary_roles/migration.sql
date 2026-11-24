ALTER TABLE "user"
  ADD COLUMN "temporaryRole" "UserRole",
  ADD COLUMN "temporaryRoleUntil" TIMESTAMPTZ(3),
  ADD CONSTRAINT "user_temporary_role_pair"
    CHECK (("temporaryRole" IS NULL) = ("temporaryRoleUntil" IS NULL));

CREATE TABLE "UserRoleChange" (
  "id" SERIAL PRIMARY KEY,
  "actorId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "role" "UserRole" NOT NULL,
  "expiresAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
