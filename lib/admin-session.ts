import { env } from "cloudflare:workers";
import { digest } from "./store";
import type { AccountRole } from "./roles";

const cookieName = "__Host-clubhub-admin";
const sessionLifetime = 12 * 60 * 60;
const setupLifetime = 15 * 60;
const tokenPattern = /^[a-f0-9]{64}$/;

export function adminSetupDigest() {
  const value = env.CLUBHUB_ADMIN_CODE_SHA256;
  return value && tokenPattern.test(value) ? value : null;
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
  return Boolean(await db.prepare(`SELECT 1 FROM admin_sessions WHERE token_hash=? AND expires_at>?
    AND EXISTS (SELECT 1 FROM admin_password WHERE id=1 AND setup_digest=?)`)
    .bind(session, Date.now(), adminSetupDigest()).first());
}

export async function createAdminSession(db: D1Database, passwordHash: string, previous: string | null) {
  const token = randomSessionToken(), tokenHash = await digest(token);
  const now = Date.now();
  const [insert] = await db.batch([
    db.prepare(`INSERT INTO admin_sessions(token_hash, expires_at)
      SELECT ?1, ?2 FROM admin_password WHERE id=1 AND setup_digest=?3 AND password_hash=?4`)
      .bind(tokenHash, now + sessionLifetime * 1000, adminSetupDigest(), passwordHash),
    db.prepare("DELETE FROM admin_sessions WHERE expires_at<=? OR token_hash=?").bind(now, previous),
    db.prepare("DELETE FROM role_sessions WHERE token_hash=?").bind(previous),
    db.prepare("DELETE FROM password_setups WHERE token_hash=?").bind(previous),
  ]);
  return insert.meta.changes ? { cookie: sessionCookie(token, sessionLifetime), tokenHash } : null;
}

export async function createRoleSession(db: D1Database, accountId: string, passwordHash: string, previous: string | null) {
  const token = randomSessionToken();
  const tokenHash = await digest(token);
  const now = Date.now();
  const [insert] = await db.batch([
    db.prepare(`INSERT INTO role_sessions(token_hash, account_id, expires_at)
      SELECT ?1, id, ?2 FROM role_accounts WHERE id=?3 AND password_hash=?4 AND active=1`)
      .bind(tokenHash, now + sessionLifetime * 1000, accountId, passwordHash),
    db.prepare("DELETE FROM role_sessions WHERE expires_at<=? OR token_hash=?").bind(now, previous),
    db.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(previous),
    db.prepare("DELETE FROM password_setups WHERE token_hash=?").bind(previous),
  ]);
  return insert.meta.changes ? { cookie: sessionCookie(token, sessionLifetime), tokenHash } : null;
}

export type PasswordSetup = {accountId: string | null; role: AccountRole | "administrator"; proof: string};

export async function createSetupSession(db: D1Database, accountId: string | null, proof: string, previous: string | null) {
  const token = randomSessionToken(), tokenHash = await digest(token), now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM password_setups WHERE expires_at<=? OR token_hash=?").bind(now, previous),
    db.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(previous),
    db.prepare("DELETE FROM role_sessions WHERE token_hash=?").bind(previous),
    db.prepare("INSERT INTO password_setups(token_hash, account_id, proof, expires_at) VALUES (?, ?, ?, ?)")
      .bind(tokenHash, accountId, proof, now + setupLifetime * 1000),
  ]);
  return { cookie: sessionCookie(token, setupLifetime), tokenHash };
}

export async function readPasswordSetup(db: D1Database, session: string | null): Promise<PasswordSetup | null> {
  if (!session) return null;
  const setup = await db.prepare(`SELECT s.account_id, s.proof, a.role FROM password_setups s
    LEFT JOIN role_accounts a ON a.id=s.account_id AND a.active=1 AND a.password_hash IS NULL AND a.code_hash=s.proof
    WHERE s.token_hash=? AND s.expires_at>? AND (a.id IS NOT NULL OR (
      s.account_id IS NULL AND s.proof=? AND NOT EXISTS (SELECT 1 FROM admin_password WHERE id=1 AND setup_digest=s.proof)
    ))`).bind(session, Date.now(), adminSetupDigest()).first<{account_id: string | null; proof: string; role: AccountRole | null}>();
  return setup ? { accountId: setup.account_id, role: setup.role ?? "administrator", proof: setup.proof } : null;
}

export async function endSession(db: D1Database, session: string | null) {
  if (session) await db.batch([
    db.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(session),
    db.prepare("DELETE FROM role_sessions WHERE token_hash=?").bind(session),
    db.prepare("DELETE FROM password_setups WHERE token_hash=?").bind(session),
  ]);
  return sessionCookie("", 0);
}

function randomSessionToken() {
  return crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
}

function sessionCookie(token: string, maxAge: number) {
  return `${cookieName}=${token}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Strict`;
}
