import { timingSafeEqual } from "node:crypto";
import { env } from "cloudflare:workers";
import { digest } from "./store";

const cookieName = "__Host-clubhub-admin";
const sessionLifetime = 12 * 60 * 60;
const tokenPattern = /^[a-f0-9]{64}$/;

export async function verifyAdminCode(code: string) {
  const expected = env.CLUBHUB_ADMIN_CODE_SHA256;
  if (!expected || !tokenPattern.test(expected)) return "unavailable";

  const actual = await digest(code);
  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"))
    ? "valid"
    : "invalid";
}

export async function readAdminSession(request: Request) {
  const cookie = request.headers.get("cookie")?.split(";")
    .map(part => part.trim())
    .find(part => part.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  return token && tokenPattern.test(token) ? digest(token) : null;
}

export async function isAdminSession(db: D1Database, session: string | null) {
  if (!session) return false;
  return Boolean(await db.prepare("SELECT 1 FROM admin_sessions WHERE token_hash=? AND expires_at>?")
    .bind(session, Date.now()).first());
}

export async function createAdminSession(db: D1Database, previous: string | null) {
  const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM admin_sessions WHERE expires_at<=? OR token_hash=?").bind(now, previous),
    db.prepare("INSERT INTO admin_sessions(token_hash, expires_at) VALUES (?, ?)")
      .bind(await digest(token), now + sessionLifetime * 1000),
  ]);
  return adminCookie(token, sessionLifetime);
}

export async function endAdminSession(db: D1Database, session: string | null) {
  if (session) await db.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(session).run();
  return adminCookie("", 0);
}

function adminCookie(token: string, maxAge: number) {
  return `${cookieName}=${token}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Strict`;
}
