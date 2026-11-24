CREATE TYPE "UserRole" AS ENUM ('admin', 'staff');
ALTER TABLE "user" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'staff';
