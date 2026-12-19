import {
  get,
  head,
  put,
  BlobNotFoundError,
  BlobPreconditionFailedError,
} from "@vercel/blob";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { examples } from "./examples";
import type { Report } from "./types";

import type { StaffData } from "./staff";
export type State = {
  staff?: StaffData;
  reports: Report[];
  owners: Record<string, string>;
  voters: Record<string, string[]>;
  next: number;
};
function initial(): State {
  return { reports: examples(Date.now()), owners: {}, voters: {}, next: 1049 };
}
// Legacy records belong to Bengaluru. Use the original seed time so the
// additional city's sample dates and IDs stay fixed even on read-only loads.
function withCities(state: State) {
  for (const r of state.reports) r.city ??= "bengaluru";
  if (!state.reports.some((r) => r.sample && r.city === "kalaburagi")) {
    const base = state.reports.find((r) => r.sample)?.created;
    state.reports.push(
      ...examples(base ? base + 7200000 : Date.now(), "kalaburagi"),
    );
  }
  return state;
}
const privateAccess = { access: "private" } as const;
function cloud() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return true;
  if (process.env.VERCEL) throw new Error("Storage configuration missing");
  return false;
}
const storeKey = "civic/v1/reports.json";
async function snapshot(writing: boolean) {
  // The HTTP validator on a downloaded file can differ from the storage API's
  // version tag. Capture the API tag before reading, so an intervening update
  // causes the conditional write to retry with fresh data.
  const version = writing
    ? await head(storeKey).catch((error) => {
        if (error instanceof BlobNotFoundError) return undefined;
        throw error;
      })
    : undefined;
  const response = await get(storeKey, { ...privateAccess, useCache: false });
  if (response?.statusCode === 200)
    return {
      data: (await new Response(response.stream).json()) as State,
      etag: version?.etag,
      found: true,
    };
  if (version) throw new Error("Index download unavailable");
  return { data: initial(), etag: undefined, found: false };
}

// Serialize local file writes for development. Production uses Blob's conditional writes.
let localQueue = Promise.resolve();
async function local(change?: (s: State) => void) {
  await mkdir(".data", { recursive: true, mode: 0o700 });
  let data: State;
  const path = ".data/reports.json";
  let isNew = false;
  try {
    data = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    data = initial();
    isNew = true;
  }
  withCities(data);
  change?.(data);
  if (change || isNew) {
    await writeFile(path + ".tmp", JSON.stringify(data), { mode: 0o600 });
    await rename(path + ".tmp", path);
  }
  return data;
}
export async function accessState(change?: (s: State) => void): Promise<State> {
  if (!cloud()) {
    const result = localQueue.then(() => local(change));
    localQueue = result.then(
      () => {},
      () => {},
    );
    return result;
  }
  for (let i = 0; i < 6; i++) {
    const { data, etag, found } = await snapshot(!!change);
    withCities(data);
    if (found && !change) return data;
    if (found && !etag) {
      if (i === 5)
        console.error("Blob version unavailable for conditional update");
      continue;
    }
    change?.(data);
    try {
      await put(storeKey, JSON.stringify(data), {
        ...privateAccess,
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ifMatch: etag,
      });
      return data;
    } catch (e) {
      if (i === 5)
        console.error("Blob write retries exhausted", {
          hasVersion: !!etag,
          conflict: e instanceof BlobPreconditionFailedError,
        });
      if (
        !(e instanceof BlobPreconditionFailedError) &&
        !(!etag && e instanceof Error && /exists|overwrite/i.test(e.message))
      )
        throw e;
      await new Promise((r) =>
        setTimeout(r, 50 + Math.random() * 100 * (i + 1)),
      );
    }
  }
  throw new Error("Concurrent updates");
}
export function publicReports(data: State, reader: string) {
  return data.reports.map((r) => ({
    ...r,
    mine: data.owners[r.id] === reader,
    voted: data.voters[r.id]?.includes(reader) ?? false,
  }));
}
export async function saveImage(image: Buffer) {
  const file = crypto.randomUUID() + ".webp";
  if (cloud())
    await put("civic/photos/" + file, image, {
      ...privateAccess,
      addRandomSuffix: false,
      contentType: "image/webp",
    });
  else {
    await mkdir(".data", { recursive: true });
    await writeFile(".data/" + file, image);
  }
  return "/api/photo/" + file;
}
export async function photo(file: string) {
  if (!/^[a-f0-9-]{36}\.webp$/.test(file)) return null;
  if (cloud())
    return (await get("civic/photos/" + file, privateAccess))?.stream;
  return readFile(".data/" + file)
    .then((buf) => new Uint8Array(buf))
    .catch(() => null);
}
