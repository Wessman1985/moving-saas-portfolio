import { isLightVehicle } from "./vehicle-type";

type Truck = { heightCm: number | null; grossWeightKg: number | null };
type Position = { lat: number; lng: number };
type Notice = { severity?: string };
type Section = { summary?: { duration?: number }; notices?: Notice[] };

export function addressKey(address: string) {
  return address.trim().replace(/\s+/g, " ").toLocaleLowerCase("sv-SE");
}

function createHereLookup() {
  const apiKey = process.env.HERE_API_KEY;
  const geocodes = new Map<string, Promise<Position | null>>();
  const deadline = Date.now() + 3400;

  async function request<T>(endpoint: string, parameters: Record<string, string>) {
    const remaining = deadline - Date.now();
    if (!apiKey || remaining <= 0) return null;
    const url = new URL(endpoint);
    url.search = new URLSearchParams({ ...parameters, apiKey }).toString();
    try {
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(remaining) });
      return response.ok ? await response.json() as T : null;
    } catch {
      return null;
    }
  }

  function geocode(address: string) {
    const key = addressKey(address);
    let pending = geocodes.get(key);
    if (!pending) {
      pending = request<{ items?: { resultType?: string; position?: Position }[] }>(
        "https://geocode.search.hereapi.com/v1/geocode",
        { q: address, in: "countryCode:SWE", types: "houseNumber", limit: "1" },
      ).then((result) => {
        const match = result?.items?.[0];
        const position = match?.position;
        return match?.resultType === "houseNumber" && position &&
          Number.isFinite(position.lat) && Number.isFinite(position.lng) ? position : null;
      });
      geocodes.set(key, pending);
    }
    return pending;
  }

  return { request, geocode, configured: Boolean(apiKey) };
}

export function locateStreetAddress(address: string) {
  return createHereLookup().geocode(address);
}

export function createTruckRouting() {
  const { request, geocode, configured } = createHereLookup();
  const routes = new Map<string, Promise<number | null>>();
  return async function travelMinutes(from: string, to: string, truck: Truck | null, hasTrailer: boolean) {
    if (addressKey(from) === addressKey(to)) return 0;
    if (!configured || !truck?.heightCm || !truck.grossWeightKg) return null;

    const light = isLightVehicle(truck.grossWeightKg);
    const key = JSON.stringify([addressKey(from), addressKey(to), truck.heightCm, truck.grossWeightKg, hasTrailer]);
    let pending = routes.get(key);
    if (!pending && routes.size < 16) {
      pending = (async () => {
        const [origin, destination] = await Promise.all([geocode(from), geocode(to)]);
        if (!origin || !destination) return null;

        const result = await request<{ routes?: { sections?: Section[] }[] }>(
          "https://router.hereapi.com/v8/routes",
          {
            origin: `${origin.lat},${origin.lng}`,
            destination: `${destination.lat},${destination.lng}`,
            transportMode: "truck",
            departureTime: "any",
            return: "summary",
            "vehicle[height]": String(truck.heightCm),
            "vehicle[grossWeight]": String(truck.grossWeightKg),
            "vehicle[trailerCount]": hasTrailer ? "1" : "0",
            ...(light ? { "vehicle[category]": "lightTruck" } : {}),
            ...(hasTrailer ? { "vehicle[speedCap]": "22.22" }
              : light ? {} : { "vehicle[speedCap]": "25" }),
          },
        );
        const sections = result?.routes?.[0]?.sections;
        if (!sections?.length || sections.some((section) =>
          section.notices?.some((notice) => notice.severity === "critical") ||
          typeof section.summary?.duration !== "number" ||
          !Number.isFinite(section.summary.duration) || section.summary.duration < 0,
        )) return null;
        return Math.ceil(sections.reduce((seconds, section) => seconds + section.summary!.duration!, 0) / 60);
      })();
      routes.set(key, pending);
    }
    return pending ?? null;
  };
}
