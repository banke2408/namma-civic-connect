export const categories = [
  "Roads & Potholes",
  "Garbage",
  "Streetlights",
  "Water Supply",
  "Drainage",
  "Trees & Parks",
  "Other",
] as const;
export const statuses = ["Open", "In Progress", "Resolved"] as const;
export const severities = ["Low", "Medium", "High", "Critical"] as const;
export type Status = (typeof statuses)[number];
export type Category = (typeof categories)[number];
export type Severity = (typeof severities)[number];
export type Coords = [number, number];
export const cityNames = ["bengaluru", "kalaburagi"] as const;
export type City = (typeof cityNames)[number];
export type Report = {
  city: City;
  id: string;
  title: string;
  description: string;
  area: string;
  landmark: string;
  category: Category;
  severity: Severity;
  author: string;
  photo?: string;
  point?: Coords;
  approximate?: boolean;
  googlePlaceId?: string;
  created: number;
  sample: boolean;
  status: Status;
  verifiedAt?: number;
  history: {
    status: Status;
    time: number;
    note: string;
    proof?: string;
    by?: string;
  }[];
  comments: { name: string; body: string; time: number }[];
  votes: number;
  voted: boolean;
  mine: boolean;
};
export type Draft = Pick<
  Report,
  | "title"
  | "description"
  | "area"
  | "landmark"
  | "category"
  | "severity"
  | "author"
  | "googlePlaceId"
  | "point"
  | "photo"
>;
export const areas: Record<string, Coords> = {
  Indiranagar: [12.9784, 77.6408],
  Koramangala: [12.9345, 77.6245],
  Jayanagar: [12.925, 77.5938],
  "HSR Layout": [12.9121, 77.6446],
  Whitefield: [12.9698, 77.7499],
  Malleshwaram: [13.0031, 77.5643],
  "JP Nagar": [12.9077, 77.5859],
  "BTM Layout": [12.9166, 77.6101],
  Hebbal: [13.0358, 77.597],
  Rajajinagar: [12.9914, 77.555],
  Marathahalli: [12.956, 77.701],
  Basavanagudi: [12.942, 77.5735],
  "Electronic City": [12.8452, 77.6602],
  Bellandur: [12.9304, 77.6784],
  Yelahanka: [13.1005, 77.594],
  Ulsoor: [12.9812, 77.62],
  Shivajinagar: [12.988, 77.604],
  Banashankari: [12.924, 77.546],
  "Richmond Town": [12.963, 77.603],
  Vijayanagar: [12.9725, 77.535],
  Domlur: [12.9611, 77.6387],
  "Kalyan Nagar": [13.02, 77.643],
  Sadashivanagar: [13.008, 77.58],
  "Frazer Town": [12.997, 77.616],
};
const kalaburagiAreas: Record<string, Coords> = {
  Fort: [17.343963, 76.831309],
  Jagat: [17.334095, 76.836539],
  Rauza: [17.347058, 76.853026],
  "Mehbub Nagar": [17.345672, 76.858361],
  "Ganesh Nagar": [17.333915, 76.858137],
  Rajapura: [17.317499, 76.848181],
  Hirapura: [17.32966, 76.803456],
  Kusnoor: [17.304346, 76.876227],
  "Vidya Nagar": [17.327545, 76.821925],
  "Station Road": [17.317658, 76.82655],
  "Sedam Road": [17.323433, 76.868597],
  "Aland Road": [17.350557, 76.822596],
  Kotnoor: [17.289737, 76.821213],
  Dabarabad: [17.349763, 76.798875],
  Sultanpur: [17.383766, 76.822312],
  "Ram Nagar": [17.365144, 76.843687],
  "University Campus": [17.313216, 76.875712],
  Brahmpur: [17.336264, 76.826156],
  "Central Bus Stand": [17.326239, 76.81732],
  "Dargah Road": [17.338359, 76.842173],
  Udanur: [17.291215, 76.793497],
  "Srinivas Saradagi": [17.325509, 76.957896],
};
type CityInfo = {
  name: string;
  alias: string;
  center: Coords;
  bounds: [number, number, number, number];
  zoom: number;
  areas: Record<string, Coords>;
  art: string;
  example: [string, string];
};
export const cities: Record<City, CityInfo> = {
  bengaluru: {
    name: "Bengaluru",
    alias: "Bangalore",
    center: [12.9716, 77.5946],
    bounds: [77.25, 12.65, 77.95, 13.35],
    zoom: 11,
    areas,
    art: "Vidhana Soudha and Namma Metro in Bengaluru",
    example: ["Indiranagar", "100 Feet Road"],
  },
  kalaburagi: {
    name: "Kalaburagi",
    alias: "Gulbarga",
    center: [17.331, 76.83342],
    bounds: [76.71, 17.23, 76.98, 17.41],
    zoom: 13,
    areas: kalaburagiAreas,
    art: "Buddha Vihar and Gulbarga Fort in Kalaburagi",
    example: ["Jagat", "Jagat Circle"],
  },
};
export function cityFrom(value?: string | null): City | undefined {
  const s = value?.trim().toLowerCase();
  return cityNames.find((c) => c === s || cities[c].alias.toLowerCase() === s);
}
export function areaPoint(area: string, city: City) {
  return Object.entries(cities[city].areas).find(
    ([a]) => a.toLowerCase() === area.trim().toLowerCase(),
  )?.[1];
}
export function age(time: number, now = Date.now()) {
  const n = Math.max(0, Math.round((now - time) / 60000));
  return n === 0
    ? "Just now"
    : n < 60
      ? n + "m ago"
      : n < 1440
        ? Math.floor(n / 60) + "h ago"
        : Math.floor(n / 1440) + "d ago";
}
export function stamp(t: number) {
  return new Date(t).toLocaleString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}
export function code(id: string) {
  return id.trim().toUpperCase().replace(/^#/, "");
}
