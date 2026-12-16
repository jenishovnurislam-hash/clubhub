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

export async function readSession(request: Request) {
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
  const token = randomSessionToken();
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM admin_sessions WHERE expires_at<=? OR token_hash=?").bind(now, previous),
    db.prepare("DELETE FROM role_sessions WHERE token_hash=?").bind(previous),
    db.prepare("INSERT INTO admin_sessions(token_hash, expires_at) VALUES (?, ?)")
      .bind(await digest(token), now + sessionLifetime * 1000),
  ]);
  return sessionCookie(token, sessionLifetime);
}

export async function createRoleSession(db: D1Database, accountId: string, codeHash: string, previous: string | null) {
  const token = randomSessionToken();
  const tokenHash = await digest(token);
  const now = Date.now();
  const [insert] = await db.batch([
    db.prepare(`INSERT INTO role_sessions(token_hash, account_id, expires_at)
      SELECT ?1, id, ?2 FROM role_accounts WHERE id=?3 AND code_hash=?4 AND active=1`)
      .bind(tokenHash, now + sessionLifetime * 1000, accountId, codeHash),
    db.prepare("DELETE FROM role_sessions WHERE expires_at<=? OR token_hash=?").bind(now, previous),
    db.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(previous),
  ]);
  return insert.meta.changes ? { cookie: sessionCookie(token, sessionLifetime), tokenHash } : null;
}

export async function endSession(db: D1Database, session: string | null) {
  if (session) await db.batch([
    db.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(session),
    db.prepare("DELETE FROM role_sessions WHERE token_hash=?").bind(session),
  ]);
  return sessionCookie("", 0);
}

function randomSessionToken() {
  return crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
}

function sessionCookie(token: string, maxAge: number) {
  return `${cookieName}=${token}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Strict`;
}
