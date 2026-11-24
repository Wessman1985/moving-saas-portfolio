ALTER TABLE "user" ADD CONSTRAINT "user_vehicle_access_role"
  CHECK (("role" = 'vehicle') = ("vehicleAccessId" IS NOT NULL)
    AND ("temporaryRole" IS NULL OR "temporaryRole" <> 'vehicle')
    AND ("role" <> 'vehicle' OR "temporaryRole" IS NULL));
