const timeZone = "Europe/Stockholm";
const dateKeyFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
});
export const moveDateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone, dateStyle: "medium",
});

export function moveDateKey(date: Date) {
  return dateKeyFormat.format(date).padStart(10, "0");
}

export function parseMoveDate(value: string) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  // The form captures a calendar day. UTC noon keeps that day in Stockholm year-round.
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

export function parseMoveDates(loading: string, unloading: string) {
  const scheduledAt = parseMoveDate(loading);
  const unloadingAt = parseMoveDate(unloading);

  if (loading && !scheduledAt) return { error: "Ange ett giltigt lastningsdatum.", field: "loadingDate" } as const;
  if (unloading && !unloadingAt) return { error: "Ange ett giltigt lossningsdatum.", field: "unloadingDate" } as const;
  if (scheduledAt && unloadingAt && unloadingAt < scheduledAt) {
    return { error: "Lossningen kan inte planeras före lastningen.", field: "unloadingDate" } as const;
  }

  return { scheduledAt, unloadingAt };
}

export function parseMoveSchedule(
  loadingDate: string, unloadingDate: string, loadingTime: string, unloadingTime: string,
) {
  const dates = parseMoveDates(loadingDate, unloadingDate);
  if (dates.error) return dates;

  if (dates.scheduledAt && !loadingTime) {
    return { error: "Ange klockslag för lastning.", field: "loadingTime" } as const;
  }
  if (dates.scheduledAt && dates.unloadingAt && loadingDate !== unloadingDate && !unloadingTime) {
    return { error: "Ange klockslag för lossning när den sker en annan dag.", field: "unloadingTime" } as const;
  }

  const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (loadingTime && (!dates.scheduledAt || !clockPattern.test(loadingTime))) {
    return { error: "Ange ett lastningsdatum och ett giltigt klockslag för lastning.", field: "loadingTime" } as const;
  }
  if (unloadingTime && (!dates.unloadingAt || !clockPattern.test(unloadingTime))) {
    return { error: "Ange ett lossningsdatum och ett giltigt klockslag för lossning.", field: "unloadingTime" } as const;
  }
  if (loadingDate === unloadingDate && loadingTime && unloadingTime && unloadingTime < loadingTime) {
    return { error: "Klockslaget för lossning kan inte ligga före lastningen samma dag.", field: "unloadingTime" } as const;
  }

  return {
    scheduledAt: dates.scheduledAt,
    unloadingAt: dates.unloadingAt,
    loadingClock: loadingTime || null,
    unloadingClock: unloadingTime || null,
  };
}
