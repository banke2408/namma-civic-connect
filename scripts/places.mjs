import fs from "node:fs";
const city = process.argv[2];
if (!["bengaluru", "kalaburagi"].includes(city))
  throw Error("Choose bengaluru or kalaburagi");
const box =
  city === "kalaburagi" ? "17.23,76.71,17.41,76.97" : "12.84,77.45,13.12,77.76";
const filters =
  city === "kalaburagi"
    ? [
        "place",
        "amenity",
        "railway=station",
        "tourism",
        "historic",
        "leisure",
        "aeroway=aerodrome",
        "highway",
        "shop",
        "office=government",
        "junction",
        "public_transport",
        "landuse=residential",
        "natural=water",
        "man_made=tower",
      ]
    : [
        'place~"^(suburb|neighbourhood|quarter|city)$"',
        'amenity~"university|bus_station|townhall|library"',
        "railway=station",
        'tourism~"museum|attraction|gallery"',
        'historic~"fort|palace|monument"',
        "leisure=park",
        "shop=mall",
        'highway~"^primary$"',
      ];
const query =
  "[out:json][timeout:60];(" +
  filters.map((k) => 'nwr["name"][' + k + "](" + box + ");").join("") +
  ");out center;";
const response = await fetch("https://ovp.dresel.systems/api-as/interpreter", {
  method: "POST",
  headers: {
    "User-Agent":
      "NammaCivicConnect/1.0 (https://namma-civic-connect.vercel.app)",
  },
  body: new URLSearchParams({ data: query }),
});
if (!response.ok) throw Error("Failed to fetch OpenStreetMap data");
const data = await response.json();
if (!data.elements?.length || data.remark)
  throw Error("Incomplete OpenStreetMap data");
const rows = [];
for (const item of data.elements) {
  const { lat, lon } = item.center || item;
  const t = item.tags;
  const name = (t["name:en"] || t.name).trim();
  if (!lat || !lon || name.length < 2 || name.length > 120) continue;
  const type =
    t.place ||
    t.amenity ||
    (t.railway
      ? "station"
      : t.highway
        ? t.highway === "bus_stop"
          ? "bus stop"
          : "road"
        : t.aeroway
          ? "airport"
          : t.shop || t.historic || t.leisure || t.tourism || "landmark");
  const extras = [
    t.name,
    t["name:kn"],
    t.alt_name,
    t.short_name,
    t.old_name,
    t["addr:suburb"],
    t["addr:street"],
  ].filter((x) => x && x !== name);
  if (/mahatma gandhi road/i.test(name)) extras.push("MG Road", "M G Road");
  if (t.railway)
    extras.push(
      "railway station",
      t.station === "subway" ? "metro station" : "",
    );
  if (/buddha vihara/i.test(name)) extras.push("buddha vihar", "ಬುದ್ಧ ವಿಹಾರ");
  if (/gulbarga|kalaburagi/i.test(name))
    extras.push(
      name
        .replace(/gulbarga/i, "Kalaburagi")
        .replace(/Kalaburagi Junction/i, "Kalaburagi Railway Station"),
      name.replace(/kalaburagi/i, "Gulbarga"),
    );
  if (/kalaburagi bus station/i.test(name))
    extras.push("Central Bus Stand", "KSRTC bus stand");
  if (/dargah of bande nawaz/i.test(name))
    extras.push("Khwaja Banda Nawaz Dargah", "Bande Nawaz Dargah");
  const row = [
    name,
    type.replaceAll("_", " "),
    +lat.toFixed(7),
    +lon.toFixed(7),
    [...new Set(extras)].join(" "),
  ];
  rows.push(row);
}
fs.mkdirSync("public/places", { recursive: true });
fs.writeFileSync(
  "public/places/" + city + ".json",
  JSON.stringify({
    source: "© OpenStreetMap contributors · ODbL 1.0",
    date: data.osm3s.timestamp_osm_base,
    rows,
  }) + "\n",
);
console.log(city, rows.length);
