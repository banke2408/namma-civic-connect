import { NextRequest } from "next/server";
import { z } from "zod";
import { cities, cityNames } from "@/lib/types";
import { guard, fail } from "@/lib/http";

// Keep the API key server-side. The report only needs the selected place ID.
export async function POST(req: NextRequest) {
  const denied = guard(req, "google-places", 35, 2048);
  if (denied) return denied;
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return fail("Google Maps is unavailable. Try the street map.", 503);
  const input = z
    .object({
      city: z.enum(cityNames).default("bengaluru"),
      q: z.string().trim().min(3).max(170),
    })
    .safeParse(await req.json().catch(() => null));
  if (!input.success) return fail("Type a street or a landmark.");
  const [west, south, east, north] = cities[input.data.city].bounds;
  try {
    const response = await fetch(
      "https://places.googleapis.com/v1/places:autocomplete",
      {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask":
            "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
        },
        body: JSON.stringify({
          input: input.data.q,
          locationRestriction: {
            rectangle: {
              low: { latitude: south, longitude: west },
              high: { latitude: north, longitude: east },
            },
          },
          includedRegionCodes: ["in"],
        }),
      },
    );
    if (!response.ok) throw Error("Places lookup failed");
    const json = await response.json();
    const places = [];
    for (const item of json.suggestions || []) {
      const p = item.placePrediction;
      if (!p?.placeId || !p.structuredFormat?.mainText?.text) continue;
      places.push({
        id: p.placeId,
        name: p.structuredFormat.mainText.text,
        detail: p.structuredFormat.secondaryText?.text || "",
      });
    }
    return Response.json(
      { places },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return fail(
      "Google Maps search is unavailable. Try the street map or paste coordinates.",
      503,
    );
  }
}
