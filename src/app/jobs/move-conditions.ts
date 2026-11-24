import type { ElevatorType } from "../../generated/prisma/enums";

export const elevatorLabels = {
  NONE: "Ingen hiss",
  SMALL: "Liten",
  MEDIUM: "Medium",
  LARGE: "Stor",
  FREIGHT: "Godshiss",
} satisfies Record<ElevatorType, string>;

export const moveConditionChecks = [
  ["hasBasement", "Källare"],
  ["hasAttic", "Vind"],
  ["hasHeavyLifting", "Tunga lyft"],
] as const;

export const unloadingConditionChecks = [
  ["unloadingHasBasement", "Källare"],
  ["unloadingHasAttic", "Vind"],
] as const;
