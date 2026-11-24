ALTER TABLE "user" ADD COLUMN "archivedAt" TIMESTAMPTZ(3);

CREATE TABLE "StaffProfile" (
  "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "address" TEXT,
  "postalCode" TEXT,
  "city" TEXT,
  "phone" TEXT,
  "bank" TEXT,
  "bankDetails" TEXT
);
