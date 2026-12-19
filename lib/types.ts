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
export type Report = {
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
  history: { status: Status; time: number; note: string }[];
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
export function areaPoint(area: string) {
  return Object.entries(areas).find(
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
