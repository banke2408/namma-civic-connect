import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { cityNames, type City, type Report } from "./types";
import { activeIn, type Member, type Desk, type Event } from "./team";
import type { State } from "./store";

export type Account = Member & { digest: string };
type Session = { userId: string; expires: number };
export type StaffData = {
  accounts: Account[];
  sessions: Record<string, Session>;
  assignments: Record<string, string>;
  events: Event[];
};
const initialAccounts = z
  .array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      username: z.string(),
      role: z.enum(["super", "admin", "officer"]),
      cities: z.array(z.enum(cityNames)).min(1),
      paused: z.array(z.enum(cityNames)),
      digest: z.string().regex(/^[a-f0-9]{32}:[a-f0-9]{64}$/),
    }),
  )
  .min(1);

export class Denied extends Error {
  constructor(
    message = "You don't have permission for this action.",
    readonly status = 403,
  ) {
    super(message);
  }
}

// Only the first successful login initializes the directory. Loading a deployment
// again must never reinstate a suspended account or undo a password change.
export function directory(state: State): StaffData {
  if (process.env.VERCEL && process.env.VERCEL_ENV !== "production")
    throw new Denied("Staff access is disabled on previews.", 503);
  if (!state.staff) {
    const seed = process.env.STAFF_BOOTSTRAP;
    if (!seed) throw new Denied("Staff access has not been set up.", 503);
    state.staff = {
      accounts: initialAccounts.parse(
        JSON.parse(Buffer.from(seed, "base64url").toString("utf8")),
      ),
      sessions: {},
      assignments: {},
      events: [],
    };
  }
  return state.staff;
}
const secure = !!process.env.VERCEL || process.env.NODE_ENV === "production";
const cookie = secure ? "__Host-namma-staff" : "namma-staff";
const lifetime = 8 * 60 * 60;
export function sessionKey(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
export function sessionFor(req: NextRequest) {
  return sessionKey(req.cookies.get(cookie)?.value ?? "");
}
export function setSession(res: NextResponse, token = "") {
  res.cookies.set(cookie, token, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    maxAge: token ? lifetime : 0,
  });
  return res;
}
export function newSession(data: StaffData, user: Account, key: string) {
  const token = randomBytes(32).toString("base64url");
  delete data.sessions[key];
  const now = Date.now();
  for (const [id, s] of Object.entries(data.sessions))
    if (s.expires <= now) delete data.sessions[id];
  data.sessions[sessionKey(token)] = {
    userId: user.id,
    expires: now + lifetime * 1000,
  };
  return token;
}
export function revoke(data: StaffData, id: string) {
  for (const [key, s] of Object.entries(data.sessions))
    if (s.userId === id) delete data.sessions[key];
}
export function enabled(user: Member) {
  return user.cities.some((city) => activeIn(user, city));
}
export function signedIn(data: StaffData, key: string) {
  const session = data.sessions[key];
  const user = session && data.accounts.find((a) => a.id === session.userId);
  if (!user || session.expires <= Date.now() || !enabled(user))
    throw new Denied("Please sign in to continue.", 401);
  return user;
}
export function canSee(data: StaffData, user: Member, report: Report) {
  return (
    activeIn(user, report.city) &&
    (user.role !== "officer" || data.assignments[report.id] === user.id)
  );
}
export function getTicket(
  state: State,
  data: StaffData,
  user: Account,
  id: string,
) {
  const r = state.reports.find((r) => r.id === id);
  if (!r || !canSee(data, user, r)) throw new Denied();
  return r;
}
export function manager(user: Member, city: City) {
  if (user.role === "officer" || !activeIn(user, city)) throw new Denied();
}
export function record(
  data: StaffData,
  user: Member,
  message: string,
  city?: City,
) {
  data.events.unshift({ time: Date.now(), by: user.name, city, message });
  data.events.length = Math.min(data.events.length, 500);
}
function profile(
  { id, name, username, role, cities, paused }: Account,
  scope = cityNames as readonly City[],
): Member {
  return {
    id,
    name,
    username,
    role,
    cities: cities.filter((c) => scope.includes(c)),
    paused: paused.filter((c) => scope.includes(c)),
  };
}
export function workspace(state: State, key: string): Desk {
  const data = directory(state);
  const user = signedIn(data, key);
  const scope = user.cities.filter((c) => activeIn(user, c));
  return {
    user: profile(user, scope),
    expires: data.sessions[key].expires,
    reports: state.reports
      .filter((r) => canSee(data, user, r))
      .map((r) => ({ ...r, officer: data.assignments[r.id] })),
    team: data.accounts
      .filter(
        (a) =>
          user.role === "super" ||
          (user.role === "admin" &&
            a.role === "officer" &&
            a.cities.some((c) => scope.includes(c))),
      )
      .map((a) => profile(a, scope)),
    events: data.events
      .filter(
        (e) =>
          user.role === "super" ||
          (user.role === "admin" && e.city && scope.includes(e.city)),
      )
      .slice(0, 100),
  };
}
