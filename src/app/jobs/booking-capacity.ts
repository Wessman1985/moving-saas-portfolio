import { Prisma } from "../../generated/prisma/client";
import { formatDuration } from "../../lib/duration";
import { moveDateFormat, moveDateKey, parseMoveDate } from "../../lib/move-date";
import { addressKey, createTruckRouting } from "../../lib/truck-routing";
import { getPrisma } from "../../lib/prisma";
import { dailyLimitHours } from "./booking-limit";

export const dailyLimitMinutes = dailyLimitHours * 60;

export const planningFields = {
  scheduledAt: true,
  unloadingAt: true,
  estimatedMinutes: true,
  plannedLoadingMinutes: true,
  plannedUnloadingMinutes: true,
} satisfies Prisma.JobSelect;

type Plan = Prisma.JobGetPayload<{ select: typeof planningFields }>;
export const truckFields = { heightCm: true, grossWeightKg: true } as const;

export const routePlanningFields = {
  ...planningFields,
  title: true,
  vehicleId: true,
  fromAddress: true,
  toAddress: true,
  loadingClock: true,
  unloadingClock: true,
  hasTrailer: true,
  loadingTravelFrom: true,
  loadingTravelMinutes: true,
  unloadingTravelFrom: true,
  unloadingTravelMinutes: true,
  vehicle: { select: truckFields },
} satisfies Prisma.JobSelect;

type RoutePlan = Prisma.JobGetPayload<{ select: typeof routePlanningFields }>;
type Allocation = { date: string; minutes: number };
type BookingReader = Pick<Prisma.TransactionClient, "job">;

export function planningTimes(plan: Plan) {
  const loadingDate = plan.scheduledAt && moveDateKey(plan.scheduledAt);
  const unloadingDate = plan.unloadingAt && moveDateKey(plan.unloadingAt);
  const split = Boolean(loadingDate && unloadingDate && loadingDate !== unloadingDate);
  const fallback = !split && plan.plannedLoadingMinutes === null && plan.plannedUnloadingMinutes === null
    ? plan.estimatedMinutes
    : null;

  return {
    loadingDate,
    unloadingDate,
    split,
    loadingMinutes: plan.plannedLoadingMinutes ?? (loadingDate || !unloadingDate ? fallback : null),
    unloadingMinutes: plan.plannedUnloadingMinutes ?? (!loadingDate && unloadingDate ? fallback : null),
  };
}

function getAllocation(plan: Plan): Allocation[] | null {
  const { loadingDate, unloadingDate, split, loadingMinutes, unloadingMinutes } = planningTimes(plan);
  if (split) {
    if (loadingMinutes === null || unloadingMinutes === null) return null;
    return [
      { date: loadingDate!, minutes: loadingMinutes },
      { date: unloadingDate!, minutes: unloadingMinutes },
    ];
  }

  const date = loadingDate ?? unloadingDate;
  return date && (loadingMinutes !== null || unloadingMinutes !== null)
    ? [{ date, minutes: (loadingMinutes ?? 0) + (unloadingMinutes ?? 0) }]
    : null;
}

export function bookingPlanError(plan: Plan) {
  if (!plan.scheduledAt) return "Ange ett lastningsdatum innan du bokar uppdraget.";
  const allocation = getAllocation(plan);
  if (!allocation) return planningTimes(plan).split
    ? "Ange planerad tid för både lastningsdagen och lossningsdagen."
    : "Ange planerad arbetstid innan du bokar uppdraget.";
  if (allocation.some(({ minutes }) => minutes <= 0)) {
    return "Ange minst en minut planerad arbetstid per bokad dag.";
  }
  return null;
}

const dayMs = 24 * 60 * 60 * 1000;
const searchDays = 90;

function dateRange(first: Date, last: Date) {
  // UTC bounds cover the full Stockholm dates even when the clocks change.
  return { gte: new Date(first.getTime() - dayMs), lt: new Date(last.getTime() + dayMs) };
}

type Stop = {
  date: string;
  start: number | null;
  minutes: number;
  title: string;
  from: string;
  to: string;
  manualFrom: string | null;
  manualMinutes: number | null;
  vehicle: RoutePlan["vehicle"];
  hasTrailer: boolean;
};

function stopsFor(plan: RoutePlan): Stop[] {
  const allocation = getAllocation(plan) ?? [];
  const { loadingDate, split } = planningTimes(plan);
  return allocation.map(({ date, minutes }) => {
    const unloading = !loadingDate || (split && date !== loadingDate);
    const clock = unloading ? plan.unloadingClock : plan.loadingClock;
    const [hours, remainder] = clock?.split(":").map(Number) ?? [];
    return {
      date, minutes, title: plan.title,
      start: clock ? hours * 60 + remainder : null,
      from: unloading ? plan.toAddress : plan.fromAddress,
      to: unloading || !split ? plan.toAddress : plan.fromAddress,
      manualFrom: unloading ? plan.unloadingTravelFrom : plan.loadingTravelFrom,
      manualMinutes: unloading ? plan.unloadingTravelMinutes : plan.loadingTravelMinutes,
      vehicle: plan.vehicle,
      hasTrailer: plan.hasTrailer,
    };
  });
}

async function bookedDays(db: BookingReader, jobId: string, vehicleId: string | null, ranges: ReturnType<typeof dateRange>[]) {
  const jobs = await db.job.findMany({
    where: {
      id: { not: jobId },
      vehicleId,
      status: { not: "QUOTE" },
      OR: ranges.flatMap((range) => [{ scheduledAt: range }, { unloadingAt: range }]),
    },
    select: routePlanningFields,
  });

  return collectBookedDays(jobs);
}

function collectBookedDays(jobs: RoutePlan[]) {
  const stops = new Map<string, Stop[]>();
  const unknown = new Set<string>();
  for (const job of jobs) {
    const parts = stopsFor(job);
    if (parts.length) {
      for (const part of parts) {
        const day = stops.get(part.date) ?? [];
        day.push(part);
        stops.set(part.date, day);
      }
    } else {
      const { loadingDate, unloadingDate } = planningTimes(job);
      if (loadingDate) unknown.add(loadingDate);
      if (unloadingDate) unknown.add(unloadingDate);
    }
  }
  return { stops, unknown };
}

export async function previousStopAddresses(db: BookingReader, jobId: string, plan: RoutePlan) {
  const stops = stopsFor(plan);
  const result = { loading: null as string | null, unloading: null as string | null };
  if (!stops.length) return result;

  const ranges = stops.map(({ date }) => {
    const noon = parseMoveDate(date)!;
    return dateRange(noon, noon);
  });
  const bookings = await bookedDays(db, jobId, plan.vehicleId, ranges);
  const { loadingDate } = planningTimes(plan);

  for (const stop of stops) {
    if (stop.start === null || bookings.unknown.has(stop.date)) continue;
    const sameDay = bookings.stops.get(stop.date) ?? [];
    if (sameDay.some((item) => item.start === null)) continue;
    const previous = sameDay
      .filter((item) => item.start! < stop.start!)
      .sort((a, b) => b.start! - a.start!)[0];
    if (previous) result[stop.date === loadingDate ? "loading" : "unloading"] = previous.to;
  }
  return result;
}

type Routing = ReturnType<typeof createTruckRouting>;
type Bookings = Awaited<ReturnType<typeof bookedDays>>;

function tripTimes(ordered: Stop[], routing: Routing) {
  return Promise.all(ordered.slice(1).map(async (stop, index) => {
    const previous = ordered[index];
    const manual = stop.manualFrom && addressKey(stop.manualFrom) === addressKey(previous.to)
      ? stop.manualMinutes : null;
    const minutes = manual ?? await routing(previous.to, stop.from, stop.vehicle, stop.hasTrailer);
    return { previous, stop, minutes };
  }));
}

export async function remainingVehicleTime(db: BookingReader, jobId: string, days: string[]) {
  const ranges = days.map(day => {
    const date = parseMoveDate(day)!;
    return dateRange(date, date);
  });
  const jobs = await db.job.findMany({
    where: {
      id: { not: jobId }, vehicleId: { not: null }, status: { not: "QUOTE" },
      OR: ranges.flatMap(range => [{ scheduledAt: range }, { unloadingAt: range }]),
    },
    select: routePlanningFields,
  });
  const byVehicle = new Map<string, RoutePlan[]>();
  for (const job of jobs) {
    if (!job.vehicleId) continue;
    const group = byVehicle.get(job.vehicleId) ?? [];
    group.push(job);
    byVehicle.set(job.vehicleId, group);
  }
  const routing = createTruckRouting();
  const results = await Promise.all(Array.from(byVehicle, async ([vehicleId, vehicleJobs]) => {
    const booked = collectBookedDays(vehicleJobs);
    const summaries = await Promise.all(days.map(async day => {
      if (booked.unknown.has(day)) return { day, minutes: null, incomplete: true };
      const stops = booked.stops.get(day) ?? [];
      const planned = stops.reduce((sum, stop) => sum + stop.minutes, 0);
      const missingClock = stops.length > 1 && stops.some(stop => stop.start === null);
      const ordered = [...stops].sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
      const trips = missingClock ? [] : await tripTimes(ordered, routing);
      const occupied = planned + trips.reduce((sum, trip) => sum + (trip.minutes ?? 0), 0);
      return {
        day, minutes: Math.max(0, dailyLimitMinutes - occupied),
        incomplete: missingClock || trips.some(trip => trip.minutes === null),
      };
    }));
    return [vehicleId, summaries] as const;
  }));
  return Object.fromEntries(results);
}

async function dayConflict(bookings: Bookings, next: Stop, routing: Routing) {
  const day = moveDateFormat.format(parseMoveDate(next.date)!);
  const existing = bookings.stops.get(next.date) ?? [];
  if (bookings.unknown.has(next.date)) return `${day}: ett bokat uppdrag saknar planerad tid.`;

  const ordered = [...existing, next];
  const work = ordered.reduce((sum, stop) => sum + stop.minutes, 0);
  const capacityWarning = (travel: number) => {
    const available = Math.max(dailyLimitMinutes - (work - next.minutes) - travel, 0);
    const warning = `Önskad tid (${day}): ${formatDuration(next.minutes)}\nTillgänglig tid: ${formatDuration(available)}`;
    return travel > 0 ? `${warning}\nKörtid mellan uppdrag: ${formatDuration(travel)}` : warning;
  };
  if (ordered.length === 1) return work > dailyLimitMinutes ? capacityWarning(0) : null;

  const missingClock = ordered.find((stop) => stop.start === null);
  if (missingClock) {
    return work > dailyLimitMinutes ? capacityWarning(0)
      : `${day}: ange startklockslag på ”${missingClock.title}” för att kontrollera körtiden mellan uppdragen.`;
  }
  ordered.sort((a, b) => a.start! - b.start!);

  const overlap = ordered.slice(1).findIndex((stop, index) => {
    const previous = ordered[index];
    return previous.start! + previous.minutes > stop.start!;
  });
  if (overlap !== -1) {
    const previous = ordered[overlap];
    const stop = ordered[overlap + 1];
    const end = previous.start! + previous.minutes;
    const clock = `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
    const endLabel = end < 1440 ? `slutar enligt plan kl. ${clock}` : "slutar enligt plan efter midnatt";
    return `${day}: ”${stop.title}” överlappar ”${previous.title}”, som ${endLabel}.`;
  }

  const trips = await tripTimes(ordered, routing);

  let totalTravel = 0;
  let missingTrip: (typeof trips)[number] | undefined;
  for (const trip of trips) {
    if (trip.minutes === null) missingTrip ??= trip;
    else totalTravel += trip.minutes;
  }
  if (work + totalTravel > dailyLimitMinutes) return capacityWarning(totalTravel);
  if (missingTrip) {
    return `${day}: körtid saknas från ${missingTrip.previous.to} till ”${missingTrip.stop.title}”. Välj ett fordon med mått och vikt, eller ange manuell körtid till det uppdraget.`;
  }

  for (const { previous, stop, minutes } of trips) {
    if (previous.start! + previous.minutes + minutes! > stop.start!) {
      return `${day}: ”${stop.title}” börjar för tidigt efter ”${previous.title}”. Körtid mellan uppdragen: ${formatDuration(minutes!)}.`;
    }
  }
  return null;
}

async function nextAvailableDates(db: BookingReader, jobId: string, vehicleId: string | null, stops: Stop[], routing: Routing) {
  if (stops.some(({ minutes }) => minutes > dailyLimitMinutes)) return null;

  const requested = stops.map((stop) => ({
    stop, noon: parseMoveDate(stop.date)!.getTime(),
  }));
  const first = new Date(requested[0].noon + dayMs);
  const last = new Date(requested[requested.length - 1].noon + searchDays * dayMs);
  const bookings = await bookedDays(db, jobId, vehicleId, [dateRange(first, last)]);

  for (let offset = 1; offset <= searchDays; offset++) {
    const candidates = requested.map(({ noon, stop }) => {
      const date = new Date(noon + offset * dayMs);
      return { date, stop: { ...stop, date: moveDateKey(date) } };
    });
    if (candidates.some(({ date }) => date.getUTCFullYear() > 9999)) break;

    const conflicts = await Promise.all(candidates.map(({ stop }) => dayConflict(bookings, stop, routing)));
    if (conflicts.every((conflict) => !conflict)) {
      return candidates.map(({ date }) => moveDateFormat.format(date));
    }
  }
  return null;
}

export async function capacityError(db: BookingReader, jobId: string, plan: RoutePlan) {
  const stops = stopsFor(plan);
  if (!stops.length) return null;

  const ranges = stops.map(({ date }) => {
    const noon = parseMoveDate(date)!;
    return dateRange(noon, noon);
  });
  const bookings = await bookedDays(db, jobId, plan.vehicleId, ranges);
  const routing = createTruckRouting();
  const warnings = await Promise.all(stops.map((stop) => dayConflict(bookings, stop, routing)));
  const warning = warnings.find(Boolean);
  if (!warning || stops.some(({ minutes }) => minutes > dailyLimitMinutes)) return warning ?? null;

  const suggestion = await nextAvailableDates(db, jobId, plan.vehicleId, stops, routing);
  if (!suggestion) return `${warning}\n\nInget passande datum kunde bekräftas inom ${searchDays} dagar.`;
  const [loading, unloading] = suggestion;
  return unloading
    ? `${warning}\n\nFörsta lediga förslag: lastning ${loading}, lossning ${unloading}.`
    : `${warning}\n\nFörsta lediga förslag: ${loading}.`;
}

export async function bookInTransaction<T>(callback: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await getPrisma().$transaction(callback, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 10000,
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034" || attempt === 3) {
        throw error;
      }
    }
  }
}
