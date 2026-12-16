import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { digest } from "./store";

const settings = { N: 1 << 15, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
const windowMs = 10 * 60 * 1000;

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, settings, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt-v1:${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function matchesPassword(password: string, hash: string) {
  const fields = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/.exec(hash);
  if (!fields) return false;
  const key = await derive(password, Buffer.from(fields[1], "hex"));
  return timingSafeEqual(key, Buffer.from(fields[2], "hex"));
}

export function matchesDigest(value: string, expected: string) {
  return /^[a-f0-9]{64}$/.test(expected) && timingSafeEqual(Buffer.from(value, "hex"), Buffer.from(expected, "hex"));
}

export async function allowLogin(db: D1Database, request: Request, subject: string, limit = 12) {
  const address = request.headers.get("CF-Connecting-IP") ?? "local";
  const bucket = await digest(`login:${subject}:${address}`);
  const now = Date.now();
  const [, result] = await db.batch([
    db.prepare("DELETE FROM login_attempts WHERE expires_at<=?").bind(now),
    db.prepare(`INSERT INTO login_attempts(bucket,count,expires_at) VALUES (?1,1,?2)
      ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<?3`)
      .bind(bucket, now + windowMs, limit),
  ]);
  return { allowed: Boolean(result.meta.changes), bucket };
}

export async function clearLoginAttempts(db: D1Database, bucket: string) {
  await db.prepare("DELETE FROM login_attempts WHERE bucket=?").bind(bucket).run();
}
