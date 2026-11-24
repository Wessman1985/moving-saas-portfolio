ALTER TYPE "UserRole" ADD VALUE 'vehicle';
ALTER TABLE "user" ADD COLUMN "vehicleAccessId" UUID;
CREATE UNIQUE INDEX "user_vehicleAccessId_key" ON "user"("vehicleAccessId");
ALTER TABLE "user" ADD CONSTRAINT "user_vehicleAccessId_fkey"
  FOREIGN KEY ("vehicleAccessId") REFERENCES "Vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
