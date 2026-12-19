import { NextRequest } from "next/server";
import { z } from "zod";
import { guard, fail } from "@/lib/http";
import { inCity, type Place } from "@/lib/places";
import { cities, cityNames, type City, type Coords } from "@/lib/types";

const feature = z.object({
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
  properties: z.object({
    name: z.string().optional(),
    street: z.string().optional(),
    housenumber: z.string().optional(),
    locality: z.string().optional(),
    district: z.string().optional(),
    city: z.string().optional(),
    postcode: z.string().optional(),
    osm_value: z.string().optional(),
  }),
});
const querySchema = z.object({
  city: z.enum(cityNames).default("bengaluru"),
  q: z.string().trim().min(3).max(170),
});
const cache = new Map<string, { until: number; places: Place[] }>();
const pending = new Map<string, Promise<Place[]>>();
async function lookup(q: string, city: City) {
  const { center, bounds } = cities[city];
  const params = new URLSearchParams({
    q,
    bbox: bounds.join(","),
    lat: String(center[0]),
    lon: String(center[1]),
    lang: "en",
    limit: "10",
  });
  const endpoint = process.env.PHOTON_URL || "https://photon.komoot.io/api/";
  const res = await fetch(endpoint + "?" + params.toString(), {
    headers: {
      "User-Agent":
        "NammaCivicConnect/1.0 (https://namma-civic-connect.vercel.app)",
    },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw Error("Place lookup unavailable");
  const { features } = await res.json();
  const places: Place[] = [];
  for (const candidate of features) {
    const data = feature.safeParse(candidate);
    if (!data.success) continue;
    const { geometry, properties: p } = data.data;
    const point: Coords = [geometry.coordinates[1], geometry.coordinates[0]];
    if (!inCity(point, city)) continue;
    const street = [p.housenumber, p.street].filter(Boolean).join(" ");
    const name = p.name || street;
    if (!name) continue;
    const area = p.locality || p.district || p.city || "";
    const parts = Array.from(
      new Set([street, p.locality, p.district, p.city, p.postcode]),
    ).filter((s) => s && s !== name);
    const kind = p.osm_value?.replaceAll("_", " ");
    const detail = [kind && kind !== "yes" ? kind : "", parts.join(", ")]
      .filter(Boolean)
      .join(" · ");
    if (
      places.some(
        (p) =>
          p.name.toLowerCase() === name.toLowerCase() &&
          Math.abs(point[0] - p.point[0]) < 0.00015 &&
          Math.abs(point[1] - p.point[1]) < 0.00015,
      )
    )
      continue;
    places.push({ name, area, detail, point });
    if (places.length === 6) break;
  }
  return places;
}
// Search only on explicit submission. Avoid sending keystrokes or GPS to a provider.
export async function POST(req: NextRequest) {
  const denied = guard(req, "places", 12, 2048);
  if (denied) return denied;
  const result = querySchema.safeParse(await req.json().catch(() => null));
  if (!result.success) return fail("Enter a street, address or landmark.");
  const q = result.data.q.replace(/\s+/g, " ");
  if (/https?:\/\//i.test(q))
    return fail("Paste the latitude and longitude from Google Maps.");
  const city = result.data.city;
  const key = city + ":" + q.toLowerCase();
  const cached = cache.get(key);
  if (cached && cached.until > Date.now())
    return Response.json({ places: cached.places });
  try {
    const request = pending.get(key) ?? lookup(q, city);
    pending.set(key, request);
    const places = await request;
    if (cache.size >= 250) cache.delete(cache.keys().next().value!);
    cache.set(key, { until: Date.now() + 3600000, places });
    return Response.json({ places });
  } catch {
    return fail(
      "Place search is unavailable. Paste coordinates or choose the spot on the map.",
      503,
    );
  } finally {
    pending.delete(key);
  }
}
