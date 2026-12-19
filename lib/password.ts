import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      32,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
}

export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(password, salt)).toString("hex");
}

export async function matches(password: string, digest?: string) {
  // Do the same expensive work for a username that does not exist.
  const [salt, expected] = digest?.split(":") ?? [
    "0".repeat(32),
    "0".repeat(64),
  ];
  const valid = timingSafeEqual(
    await derive(password, salt),
    Buffer.from(expected, "hex"),
  );
  return valid && !!digest;
}
