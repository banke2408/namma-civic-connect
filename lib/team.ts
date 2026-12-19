import type { City, Report } from "./types";
export const roles = {
  super: "Super admin",
  admin: "City admin",
  officer: "Municipal officer",
} as const;
export type Member = {
  id: string;
  name: string;
  username: string;
  role: keyof typeof roles;
  cities: City[];
  paused: City[];
};
export type Event = { time: number; by: string; city?: City; message: string };
export type Ticket = Report & { officer?: string };
export type Desk = {
  user: Member;
  reports: Ticket[];
  team: Member[];
  events: Event[];
  expires: number;
};
export type Brief = {
  summary: string;
  comments: string;
  priority: string;
  nextStep: string;
  count: number;
};
export function activeIn(member: Member, city: City) {
  return member.cities.includes(city) && !member.paused.includes(city);
}
