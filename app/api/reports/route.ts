import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import sharp from "sharp";
import {
  cityNames,
  cities,
  categories,
  severities,
  statuses,
  areaPoint,
} from "@/lib/types";
import { accessState, publicReports, saveImage } from "@/lib/store";
import { inCity } from "@/lib/places";
import { guard, fail } from "@/lib/http";

const id = z.string().regex(/^CIV-\d{4}-\d{4,}$/);
const author = z.string().trim().max(50);
const locationPoint = z.tuple([z.number(), z.number()]);
const googleId = z.string().regex(/^[A-Za-z0-9_-]{8,350}$/);
const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    city: z.enum(cityNames).default("bengaluru"),
    title: z.string().trim().min(5).max(105),
    description: z.string().trim().min(10).max(1400),
    area: z.string().trim().min(2).max(65),
    landmark: z.string().trim().min(2).max(100),
    author,
    category: z.enum(categories),
    severity: z.enum(severities),
    point: locationPoint.optional(),
    googlePlaceId: googleId.optional(),
    photo: z.string().max(3000000).optional(),
  }),
  z.object({
    action: z.literal("googlePin"),
    id,
    googlePlaceId: googleId,
    landmark: z.string().trim().min(2).max(100).optional(),
  }),
  z.object({
    action: z.literal("pin"),
    id,
    point: locationPoint,
    landmark: z.string().trim().min(2).max(100).optional(),
    area: z.string().trim().min(2).max(65).optional(),
  }),
  z.object({ action: z.literal("vote"), id, active: z.boolean() }),
  z.object({
    action: z.literal("comment"),
    id,
    author,
    body: z.string().trim().min(1).max(500),
  }),
  z.object({
    action: z.literal("update"),
    id,
    status: z.enum(statuses),
    note: z.string().trim().max(300),
  }),
]);
class Invalid extends Error {}
const cookie = "namma-resident";
function visitor(request: NextRequest) {
  const value = request.cookies.get(cookie)?.value;
  return value && z.uuid().safeParse(value).success
    ? value
    : crypto.randomUUID();
}
function reply(
  data: Awaited<ReturnType<typeof accessState>>,
  reader: string,
  newId?: string,
) {
  const res = NextResponse.json(
    { reports: publicReports(data, reader), newId },
    { headers: { "Cache-Control": "private, no-store" } },
  );
  res.cookies.set(cookie, reader, {
    httpOnly: true,
    sameSite: "lax",
    secure: !!process.env.VERCEL,
    path: "/",
    maxAge: 31536000,
  });
  return res;
}
export async function GET(req: NextRequest) {
  try {
    return reply(await accessState(), visitor(req));
  } catch (e) {
    console.error(
      "Reading reports failed",
      e instanceof Error ? e.name : "Unexpected",
    );
    return fail("Unable to load the community feed. Try again shortly.", 503);
  }
}
export async function POST(req: NextRequest) {
  const denied = guard(req, "reports", 40, 3100000);
  if (denied) return denied;
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return fail("Check your report details and select a valid city.");
  const payload = parsed.data;
  const reader = visitor(req);
  let newId: string | undefined;
  try {
    let photo: string | undefined;
    if (payload.action === "create") {
      if (payload.point && !inCity(payload.point, payload.city))
        return fail("Choose a point within " + cities[payload.city].name + ".");
      const limited = guard(req, "create", 6, 3100000);
      if (limited) return limited;
      if (payload.photo) {
        if (!/^data:image\/(webp|jpeg|png);base64,/.test(payload.photo))
          return fail("Unsupported image.");
        const image = sharp(
          Buffer.from(payload.photo.split(",")[1], "base64"),
          { limitInputPixels: 16000000 },
        );
        const meta = await image.metadata().catch(() => null);
        if (!meta || !["webp", "jpeg", "png"].includes(meta.format))
          return fail("Please choose a JPEG, WebP or PNG photo.");
        photo = await saveImage(
          await image
            .rotate()
            .resize({
              width: 1440,
              height: 1440,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 83 })
            .toBuffer(),
        );
      }
    }
    const data = await accessState((s) => {
      const now = Date.now();
      if (payload.action === "create") {
        const {
          title,
          description,
          area,
          landmark,
          category,
          severity,
          author,
          point,
        } = payload;
        newId =
          "CIV-" + new Date(now + 19800000).getUTCFullYear() + "-" + s.next++;
        s.owners[newId] = reader;
        s.reports.unshift({
          id: newId,
          city: payload.city,
          title,
          description,
          area,
          landmark,
          category,
          severity,
          author: author || "Anonymous",
          point:
            point ||
            (payload.googlePlaceId ? undefined : areaPoint(area, payload.city)),
          googlePlaceId: point ? undefined : payload.googlePlaceId,
          approximate: !point && !payload.googlePlaceId,
          photo,
          created: now,
          status: "Open",
          history: [
            { time: now, status: "Open", note: "Added to the community feed" },
          ],
          comments: [],
          votes: 0,
          voted: false,
          mine: false,
          sample: false,
        });
        return;
      }
      const report = s.reports.find((r) => r.id === payload.id);
      if (!report) throw new Invalid("Report not found.");
      if (payload.action === "vote") {
        const voters = (s.voters[report.id] ??= []);
        if (payload.active !== voters.includes(reader)) {
          if (payload.active) {
            voters.push(reader);
            report.votes++;
          } else {
            voters.splice(voters.indexOf(reader), 1);
            report.votes--;
          }
        }
      } else if (payload.action === "comment") {
        report.comments.push({
          body: payload.body,
          time: now,
          name: payload.author || "Anonymous",
        });
      } else {
        if (s.owners[report.id] !== reader)
          throw new Invalid(
            "Only the original reporter can update this issue.",
          );
        if (payload.action === "pin" || payload.action === "googlePin") {
          if (payload.action === "pin" && !inCity(payload.point, report.city))
            throw new Invalid(
              "Choose a point within " + cities[report.city].name + ".",
            );
          report.point = payload.action === "pin" ? payload.point : undefined;
          report.googlePlaceId =
            payload.action === "googlePin" ? payload.googlePlaceId : undefined;
          if (payload.landmark) report.landmark = payload.landmark;
          if (payload.action === "pin" && payload.area)
            report.area = payload.area;
          report.approximate = false;
          report.history.push({
            time: now,
            status: report.status,
            note: "The reporter updated the map pin.",
          });
          return;
        }
        if (payload.status === report.status && !payload.note)
          throw new Invalid("Add a note or choose a different status.");
        report.status = payload.status;
        report.history.push({
          time: now,
          status: payload.status,
          note: payload.note || "Updated by the reporter",
        });
      }
    });
    return reply(data, reader, newId);
  } catch (e) {
    if (e instanceof Invalid) return fail(e.message, 403);
    console.error(
      "Saving report failed",
      e instanceof Error ? e.name : "Unexpected",
    );
    return fail("Could not save that change. Please try again.", 503);
  }
}
