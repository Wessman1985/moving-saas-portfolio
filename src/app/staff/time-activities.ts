export const activityLabels = {
  WORKSHOP: "Verkstadsbesök",
  INSPECTION: "Besiktning",
  TRAINING: "Utbildning",
  OTHER: "Annat",
};

export function isActivityCategory(value: unknown): value is keyof typeof activityLabels {
  return typeof value === "string" && Object.hasOwn(activityLabels, value);
}
