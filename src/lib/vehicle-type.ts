export function isLightVehicle(grossWeightKg: number) {
  return grossWeightKg <= 3500;
}

export function vehicleCategory(type?: VehicleType | null, grossWeightKg?: number | null) {
  const category = type ?? (grossWeightKg == null ? null : isLightVehicle(grossWeightKg) ? "LIGHT_TRUCK" : "HEAVY_TRUCK");
  return category ? vehicleTypes[category] : null;
}
import type { VehicleType } from "../generated/prisma/enums";

export const vehicleTypes = {
  PASSENGER_CAR: { label: "Personbil", licence: "B" },
  VOLUME_VAN: { label: "Volymskåp", licence: "B" },
  LIGHT_TRUCK: { label: "Lätt lastbil", licence: "B" },
  HEAVY_TRUCK: { label: "Tung lastbil", licence: "C" },
} satisfies Record<VehicleType, { label: string; licence: string }>;

export function isVehicleType(value: unknown): value is VehicleType {
  return typeof value === "string" && Object.hasOwn(vehicleTypes, value);
}
