import { cities, type City, type Coords } from "./types";

export type Place = {
  name: string;
  area: string;
  detail: string;
  point: Coords;
  accuracy?: number;
};
export function inCity([lat, lon]: Coords, city: City) {
  const { bounds } = cities[city];
  return (
    lat >= bounds[1] && lat <= bounds[3] && lon >= bounds[0] && lon <= bounds[2]
  );
}
export function coordinates(pt: Coords) {
  return pt.map((n) => n.toFixed(7)).join(", ");
}
export function googleMaps(place: Coords | string, city: City) {
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(
      typeof place === "string"
        ? place + ", " + cities[city].name + ", Karnataka, India"
        : place.join(","),
    )
  );
}
// Only extract actual place coordinates. @lat,lng is a map viewport, which can
// be many blocks away from the selected place. Never fetch a pasted URL.
export function parseCoordinates(input: string): Coords | undefined {
  let text = input.trim();
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      if (!/(^|\.)google\.(com|co\.in)$/.test(url.hostname)) return;
      const place = decodeURIComponent(url.pathname).match(
        /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
      );
      text = place
        ? place[1] + "," + place[2]
        : url.searchParams.get("query") ||
          url.searchParams.get("q") ||
          url.searchParams.get("destination") ||
          decodeURIComponent(url.pathname)
            .match(/\/(?:place|search)\/([-\d.,+ ]+)/)?.[1]
            ?.replace(/\+/g, " ") ||
          "";
    } catch {
      return;
    }
  }
  const match = text.match(
    /^\s*(-?\d{1,3}(?:\.\d+)?)\s*(?:,|\s)\s*(-?\d{1,3}(?:\.\d+)?)\s*$/,
  );
  if (match) return [Number(match[1]), Number(match[2])];
}
