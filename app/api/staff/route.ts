import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guard, fail } from "@/lib/http";
import { accessState } from "@/lib/store";
import { matches, passwordHash } from "@/lib/password";
import { cityNames, statuses, type Report } from "@/lib/types";
import { activeIn, roles, type Member } from "@/lib/team";
import {
  directory,
  sessionFor,
  sessionKey,
  workspace,
  setSession,
  newSession,
  revoke,
  enabled,
  signedIn,
  Denied,
  getTicket,
  record,
  manager,
} from "@/lib/staff";
import { uploadPhoto } from "@/lib/upload";
import { analyze } from "@/lib/analysis";

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,39}$/);
const password = z.string().min(1).max(128);
const strong = password.min(15).refine((v) => v.trim().length >= 15);
const id = z.string().regex(/^CIV-\d{4}-\d{4,}$/);
const city = z.enum(cityNames);
const actions = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("login"), username, password }),
  z.strictObject({ action: z.literal("logout") }),
  z.strictObject({ action: z.literal("analyze"), id }),
  z.strictObject({
    action: z.literal("assign"),
    id,
    officer: z.uuid().nullable(),
    previous: z.uuid().nullable(),
  }),
  z.strictObject({
    action: z.literal("status"),
    id,
    status: z.enum(statuses),
    previous: z.number().int(),
    note: z.string().trim().min(3).max(300),
    proof: z.string().max(3000000).optional(),
  }),
  z.strictObject({
    action: z.literal("create"),
    username,
    password: strong,
    name: z.string().trim().min(2).max(60),
    city,
    role: z.enum(["admin", "officer"]),
  }),
  z.strictObject({
    action: z.literal("access"),
    member: z.uuid(),
    city,
    paused: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("reset"),
    member: z.uuid(),
    password: strong,
  }),
  z.strictObject({
    action: z.literal("password"),
    current: password,
    password: strong,
  }),
]);

const reply = (body: object) =>
  NextResponse.json(body, {
    headers: { "Cache-Control": "private, no-store" },
  });
function problem(e: unknown) {
  if (e instanceof Denied) return fail(e.message, e.status);
  console.error(
    "Staff request failed",
    e instanceof Error ? e.name : "Unknown",
  );
  return fail(
    "The staff workspace is temporarily unavailable. Please try again.",
    503,
  );
}
function checkStatus(
  user: Member,
  r: Report,
  p: Extract<z.infer<typeof actions>, { action: "status" }>,
) {
  if (user.role === "admin" || r.sample) throw new Denied();
  if (r.history.at(-1)?.time !== p.previous)
    throw new Denied("This issue has changed. Refresh and try again.", 409);
  if (
    user.role === "officer" &&
    (r.status === "Resolved" || p.status === "Open")
  )
    throw new Denied();
  if (p.status === "Resolved" && !p.proof)
    throw new Denied("Upload a photo of the completed work.", 400);
  if (p.status !== "Resolved" && p.proof)
    throw new Denied("Only resolutions can include a proof photo.", 400);
}
export async function GET(req: NextRequest) {
  try {
    const key = sessionFor(req);
    if (key === sessionKey("")) return fail("Please sign in to continue.", 401);
    return reply(workspace(await accessState(), key));
  } catch (e) {
    return problem(e);
  }
}

export async function POST(req: NextRequest) {
  const denied = guard(req, "staff", 60, 3100000);
  if (denied) return denied;
  const parsed = actions.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return fail(
      "Check your entries. Use a valid username and at least 15 characters for new passwords.",
    );
  const p = parsed.data;
  const key = sessionFor(req);
  try {
    if (p.action !== "login" && key === sessionKey(""))
      return fail("Please sign in to continue.", 401);
    if (p.action === "logout") {
      await accessState((s) => {
        const data = directory(s);
        signedIn(data, key);
        delete data.sessions[key];
      });
      return setSession(reply({ ok: true }));
    }
    if (p.action === "login") {
      const limited = guard(req, "staff-login", 10, 1500);
      if (limited) return limited;
      const initial = directory(await accessState()).accounts.find(
        (a) => a.username === p.username,
      );
      const invalid = new Denied("Incorrect login or inactive account.", 401);
      if (!(await matches(p.password, initial?.digest)) || !initial)
        throw invalid;
      let token = "";
      const state = await accessState((s) => {
        const data = directory(s);
        const user = data.accounts.find((a) => a.id === initial.id);
        if (!user || user.digest !== initial.digest || !enabled(user))
          throw invalid;
        token = newSession(data, user, key);
      });
      return setSession(reply(workspace(state, sessionKey(token))), token);
    }
    if (p.action === "analyze") {
      const limited = guard(req, "analysis", 10, 1000);
      if (limited) return limited;
      const state = await accessState(),
        data = directory(state);
      const ticket = getTicket(state, data, signedIn(data, key), p.id);
      const brief = await analyze(ticket);
      if (!brief)
        return fail(
          "Gemini is unavailable. Check the report and comments manually or try again later.",
          503,
        );
      return reply({ brief });
    }

    // Validate access before any upload or password work. Recheck permissions
    // against the version being written on every storage retry.
    let proof: string | undefined,
      digest: string | undefined,
      oldDigest: string | undefined;
    const newId = crypto.randomUUID();
    if (
      p.action === "status" ||
      p.action === "reset" ||
      p.action === "password" ||
      p.action === "create"
    ) {
      const state = await accessState(),
        data = directory(state),
        user = signedIn(data, key);
      if (p.action === "status") {
        checkStatus(user, getTicket(state, data, user, p.id), p);
        if (p.proof) {
          proof = await uploadPhoto(p.proof);
          if (!proof) return fail("Choose a valid JPEG, PNG or WebP file.");
        }
      } else {
        const limited = guard(req, "staff-password", 8, 2500);
        if (limited) return limited;
        if (p.action === "create") {
          manager(user, p.city);
          if (user.role !== "super" && p.role !== "officer") throw new Denied();
        }
        if (p.action === "reset" && user.role !== "super") throw new Denied();
        if (p.action === "password") {
          oldDigest = user.digest;
          if (!(await matches(p.current, oldDigest)))
            throw new Denied("Incorrect current password.");
          if (p.password === p.current)
            return fail("Choose a different password.");
        }
        digest = await passwordHash(p.password);
      }
    }
    const result = await accessState((s) => {
      const data = directory(s),
        user = signedIn(data, key);
      if (p.action === "assign" || p.action === "status") {
        const r = getTicket(s, data, user, p.id);
        if (r.sample) throw new Denied("Examples are read-only.");
        if (p.action === "assign") {
          manager(user, r.city);
          if ((data.assignments[r.id] ?? null) !== p.previous)
            throw new Denied(
              "The assignment changed. Refresh before reassigning.",
              409,
            );
          const officer = data.accounts.find((a) => a.id === p.officer);
          if (p.officer) {
            if (
              !officer ||
              officer.role !== "officer" ||
              !activeIn(officer, r.city)
            )
              throw new Denied();
            data.assignments[r.id] = officer.id;
          } else delete data.assignments[r.id];
          record(
            data,
            user,
            "#" +
              r.id +
              (officer ? " assigned to " + officer.name : " unassigned"),
            r.city,
          );
        } else {
          checkStatus(user, r, p);
          r.status = p.status;
          delete r.verifiedAt;
          r.history.push({
            status: r.status,
            note: p.note,
            by: roles[user.role],
            time: Date.now(),
            proof,
          });
          record(data, user, "#" + r.id + " · " + r.status, r.city);
        }
        return;
      }
      if (p.action === "access") {
        manager(user, p.city);
        const target = data.accounts.find((a) => a.id === p.member);
        if (
          !target ||
          !target.cities.includes(p.city) ||
          target.role === "super" ||
          (user.role === "admin" && target.role !== "officer")
        )
          throw new Denied();
        target.paused = target.paused.filter((c) => c !== p.city);
        if (p.paused) {
          target.paused.push(p.city);
          for (const r of s.reports)
            if (r.city === p.city && data.assignments[r.id] === target.id)
              delete data.assignments[r.id];
          if (!enabled(target)) revoke(data, target.id);
        }
        record(
          data,
          user,
          (p.paused ? "Suspended " : "Restored ") + target.name,
          p.city,
        );
        return;
      }
      if (!digest) throw new Denied();
      if (p.action === "create") {
        manager(user, p.city);
        if (user.role !== "super" && p.role !== "officer") throw new Denied();
        if (data.accounts.some((a) => a.username === p.username))
          throw new Denied("Username unavailable.", 409);
        data.accounts.push({
          id: newId,
          role: p.role,
          cities: [p.city],
          paused: [],
          name: p.name,
          username: p.username,
          digest,
        });
        record(
          data,
          user,
          "Added " + roles[p.role].toLowerCase() + " · " + p.name,
          p.city,
        );
      } else {
        const target =
          p.action === "reset"
            ? data.accounts.find((a) => a.id === p.member)
            : user;
        if (
          !target ||
          (p.action === "reset" &&
            (user.role !== "super" || target.role === "super")) ||
          (p.action === "password" && target.digest !== oldDigest)
        )
          throw new Denied();
        target.digest = digest;
        revoke(data, target.id);
        record(data, user, "Changed password for " + target.name);
      }
    });
    if (p.action === "password") return setSession(reply({ ok: true }));
    return reply(workspace(result, key));
  } catch (e) {
    return problem(e);
  }
}
