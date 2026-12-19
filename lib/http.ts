import { NextRequest, NextResponse } from "next/server";
const limits = new Map<string, { until: number; count: number }>();
export function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}
export function guard(
  req: NextRequest,
  action: string,
  max: number,
  bytes: number,
) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (req.headers.has("origin") &&
      req.headers.get("origin") !== req.nextUrl.origin &&
      new URL(req.headers.get("origin") || "null", "https://invalid").host !==
        req.headers.get("host"))
  )
    return fail("Invalid request.", 403);
  if (Number(req.headers.get("content-length")) > bytes)
    return fail("Please reduce the file size.", 413);
  const ip =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    "local";
  const key = action + ":" + ip;
  const now = Date.now();
  if (limits.size > 10000)
    for (const [k, v] of limits) if (v.until <= now) limits.delete(k);
  const prev = limits.get(key);
  if (!prev || prev.until <= now)
    limits.set(key, { until: now + 60000, count: 1 });
  else if (++prev.count > max)
    return fail("Please wait a minute before trying again.", 429);
}
