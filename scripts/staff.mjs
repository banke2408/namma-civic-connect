// Run with Node 24+. Generates a new set of accounts for an empty staff directory.
import { randomBytes, randomUUID } from "node:crypto";
import {
  mkdir,
  writeFile,
  readFile,
  appendFile,
  chmod,
} from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { passwordHash } from "../lib/password.ts";

const local = process.argv[2] === "--local";
if (!local && process.argv[2] !== "--production")
  throw Error("Choose --local or --production.");
const dir = join(homedir(), ".local", "share", "namma-civic-connect");
await mkdir(dir, { recursive: true, mode: 0o700 });
const url = local
  ? "http://127.0.0.1:3039/staff"
  : "https://namma-civic-connect.vercel.app/staff";
const logins = join(dir, local ? "local-logins.txt" : "staff-logins.txt");
const env = local ? ".env.local" : join(dir, "production.env");
const previous = await readFile(env, "utf8").catch((e) => {
  if (e.code !== "ENOENT") throw e;
  return "";
});
if (/^STAFF_BOOTSTRAP=.+/m.test(previous))
  throw Error("Staff accounts already configured.");
const both = ["bengaluru", "kalaburagi"];
const accounts = [];
let details =
  "Namma Civic Connect  |  " +
  (local ? "Local only" : "Private staff logins") +
  "\n" +
  url +
  "\n\nKeep this file private. Share only the relevant login with each staff member.\nChange each password under Account after signing in. This file will not update.\n";
for (const [name, prefix, role, cities] of [
  ["Bengaluru (Bangalore) admin", "blr", "admin", [both[0]]],
  ["Kalaburagi (Gulbarga) admin", "klb", "admin", [both[1]]],
  ["Super admin", "super", "super", both],
  ["Municipal officer", "officer", "officer", both],
]) {
  const username = prefix + "." + randomBytes(3).toString("hex");
  const password = randomBytes(18).toString("base64url");
  accounts.push({
    id: randomUUID(),
    username,
    name,
    role,
    cities,
    paused: [],
    digest: await passwordHash(password),
  });
  details +=
    "\n" + name + "\nUsername  " + username + "\nPassword  " + password + "\n";
}
await writeFile(logins, details, { flag: "wx", mode: 0o600 });
const seed = Buffer.from(JSON.stringify(accounts)).toString("base64url");
await appendFile(env, "\nSTAFF_BOOTSTRAP=" + seed + "\n", { mode: 0o600 });
await chmod(env, 0o600);
console.log("Saved login details in", logins, "and bootstrap hashes in", env);
