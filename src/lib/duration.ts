export const maxEstimatedMinutes = 999999;
export const maxActualMinutes = 2147483647;

export function roundUpToHalfHour(minutes: number) {
  return Math.ceil(minutes / 30) * 30;
}

export function parseDuration(hours: string, minutes: string, maxMinutes: number) {
  if (hours === "" && minutes === "") return null;
  if (![hours, minutes].every((part) => part === "" || /^\d+$/.test(part))) return undefined;

  const remainder = Number(minutes);
  const total = Number(hours) * 60 + remainder;
  return remainder <= 59 && total <= maxMinutes ? total : undefined;
}

export function splitDuration(total: number) {
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

export function formatDuration(total: number) {
  const { hours, minutes } = splitDuration(total);
  return hours ? `${hours} tim ${minutes} min` : `${minutes} min`;
}
