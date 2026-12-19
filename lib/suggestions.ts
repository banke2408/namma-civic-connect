import { cities, type City, type Coords } from "./types";
import { type Place, inCity } from "./places";

type Row = [string, string, number, number, string];
type Entry = {
  name: string;
  kind: string;
  point: Coords;
  index: string;
  title: string;
  area: string;
};
const indices = new Map<City, Promise<Entry[]>>();
const normalize = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim();
function build(city: City, rows: Row[]) {
  const info = cities[city];
  const neighborhoods = Object.entries(info.areas);
  function nearest([lat, lon]: Coords) {
    let best = 0.012 ** 2;
    let result = "";
    for (const [area, [x, y]] of neighborhoods) {
      const d = (lat - x) ** 2 + (lon - y) ** 2;
      if (d < best) {
        result = area;
        best = d;
      }
    }
    return result;
  }
  const data: Row[] = [
    [info.name, "city", ...info.center, info.alias],
    ...neighborhoods.map(([name, p]): Row => [name, "area", ...p, ""]),
    ...rows,
  ];
  return data.flatMap(([name, kind, lat, lon, aliases]): Entry[] => {
    const point: Coords = [lat, lon];
    if (!inCity(point, city)) return [];
    const area = kind === "area" ? name : kind === "city" ? "" : nearest(point);
    return [
      {
        name,
        kind,
        point,
        area,
        title: normalize(name),
        index: normalize([name, kind, aliases, area].join(" ")),
      },
    ];
  });
}
export function indexFor(city: City) {
  const cached = indices.get(city);
  if (cached) return cached;
  const index = fetch("/places/" + city + ".json")
    .then((res) => res.json())
    .then((data) => build(city, data.rows))
    .catch(() => {
      indices.delete(city);
      return build(city, []);
    });
  indices.set(city, index);
  return index;
}
export function matches(index: Entry[], query: string, city: City): Place[] {
  const info = cities[city];
  const q = normalize(query);
  if (q.length < 2) return [];
  const words = q
    .split(" ")
    .filter(
      (x) => x !== city && x !== info.alias.toLowerCase() && x !== "karnataka",
    );
  const parts = words.length ? words : [q];
  const candidates = [];
  for (const entry of index) {
    if (!parts.every((part) => entry.index.includes(part))) continue;
    const score =
      entry.title === q
        ? 0
        : entry.title.startsWith(q)
          ? 1
          : entry.title.includes(q)
            ? 2
            : entry.index.includes(q)
              ? 3
              : 4;
    candidates.push({ entry, score });
  }
  candidates.sort(
    (a, b) => a.score - b.score || a.entry.name.length - b.entry.name.length,
  );
  const result: Place[] = [];
  for (const { entry: e } of candidates) {
    if (result.some((p) => normalize(p.name) === e.title && p.area === e.area))
      continue;
    const kind = e.kind.replace(/^./, (c) => c.toUpperCase());
    result.push({
      name: e.name,
      point: e.point,
      area: e.area,
      detail: [
        kind,
        e.area && e.area !== e.name ? "Near " + e.area : "",
        info.name,
      ]
        .filter(Boolean)
        .join(" · "),
    });
    if (result.length >= 6) break;
  }
  return result;
}
