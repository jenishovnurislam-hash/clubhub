import { z } from "zod";
import { accessFor } from "./access";
import { adminSetupDigest, createAdminSession, createRoleSession, createSetupSession, readPasswordSetup } from "./admin-session";
import { fail, reply } from "./api";
import { allowLogin, clearLoginAttempts, hashPassword, matchesDigest, matchesPassword } from "./password";
import { minimumPasswordLength } from "./roles";
import { digest, stateFor } from "./store";

export const adminLogin = z.object({ action: z.literal("adminLogin"), key: z.string().min(1).max(128) });
export const roleLogin = z.object({ action: z.literal("roleLogin"), key: z.string().trim().regex(/^[A-Za-z0-9_-]{32}$/) });
export const passwordLogin = z.object({ action: z.literal("passwordLogin"), login: z.string().trim().toLowerCase().uuid(), password: z.string().min(1).max(128) });
export const setInitialPassword = z.object({ action: z.literal("setInitialPassword"), password: z.string().min(minimumPasswordLength).max(128) });

type Credentials = z.infer<typeof adminLogin | typeof roleLogin | typeof passwordLogin | typeof setInitialPassword>;
type Issued = { cookie: string; tokenHash: string } | null;

export async function signIn(request: Request, db: D1Database, session: string | null, body: Credentials) {
  if (body.action === "setInitialPassword") return completeSetup(request, db, session, body.password);
  const subject = body.action === "passwordLogin" ? "account:" + body.login : body.action;
  const attempt = await allowLogin(db, request, subject, body.action === "roleLogin" ? 40 : 12);
  if (!attempt.allowed) return fail("loginRate", 429);

  let issued: Issued = null;
  if (body.action === "adminLogin") {
    const proof = adminSetupDigest();
    if (!proof) return fail("network", 503);
    const stored = await db.prepare("SELECT password_hash FROM admin_password WHERE id=1 AND setup_digest=?")
      .bind(proof).first<string>("password_hash");
    if (stored) {
      if (await matchesPassword(body.key, stored)) issued = await createAdminSession(db, stored, session);
    } else if (matchesDigest(await digest(body.key.trim()), proof)) {
      issued = await createSetupSession(db, null, proof, session);
    }
  } else if (body.action === "roleLogin") {
    const proof = await digest(body.key);
    const id = await db.prepare("SELECT id FROM role_accounts WHERE code_hash=? AND active=1 AND password_hash IS NULL")
      .bind(proof).first<string>("id");
    if (id) issued = await createSetupSession(db, id, proof, session);
  } else {
    const hash = await db.prepare("SELECT password_hash FROM role_accounts WHERE id=? AND active=1")
      .bind(body.login).first<string>("password_hash");
    if (hash && await matchesPassword(body.password, hash)) issued = await createRoleSession(db, body.login, hash, session);
  }

  if (!issued) return fail(body.action === "roleLogin" ? "roleCode" : "badCredentials", 403);
  await clearLoginAttempts(db, attempt.bucket);
  return sessionReply(request, db, issued);
}

async function completeSetup(request: Request, db: D1Database, session: string | null, password: string) {
  const setup = await readPasswordSetup(db, session);
  if (!setup) return fail("setupExpired", 403);
  if (!password.trim() || matchesDigest(await digest(password.trim()), setup.proof)) return fail("newPassword");
  const hash = await hashPassword(password);
  const now = Date.now();
  const id = setup.accountId;

  if (id) {
    const [change] = await db.batch([
      db.prepare(`UPDATE role_accounts SET password_hash=?1 WHERE id=?2 AND active=1 AND password_hash IS NULL AND code_hash=?3
        AND EXISTS (SELECT 1 FROM password_setups WHERE token_hash=?4 AND account_id=?2 AND proof=?3 AND expires_at>?5)`)
        .bind(hash, id, setup.proof, session, now),
      db.prepare("DELETE FROM role_sessions WHERE account_id=? AND EXISTS (SELECT 1 FROM role_accounts WHERE id=? AND password_hash=?)")
        .bind(id, id, hash),
      db.prepare("DELETE FROM password_setups WHERE account_id=? AND EXISTS (SELECT 1 FROM role_accounts WHERE id=? AND password_hash=?)")
        .bind(id, id, hash),
    ]);
    return change.meta.changes ? sessionReply(request, db, await createRoleSession(db, id, hash, session)) : fail("setupExpired", 403);
  }

  const [change] = await db.batch([
    db.prepare(`INSERT INTO admin_password(id, password_hash, setup_digest)
      SELECT 1, ?1, ?2 WHERE EXISTS (
        SELECT 1 FROM password_setups WHERE token_hash=?3 AND account_id IS NULL AND proof=?2 AND expires_at>?4
      ) ON CONFLICT(id) DO UPDATE SET password_hash=excluded.password_hash, setup_digest=excluded.setup_digest
      WHERE admin_password.setup_digest<>excluded.setup_digest`).bind(hash, setup.proof, session, now),
    db.prepare("DELETE FROM admin_sessions WHERE EXISTS (SELECT 1 FROM admin_password WHERE id=1 AND password_hash=?)").bind(hash),
    db.prepare("DELETE FROM password_setups WHERE account_id IS NULL AND EXISTS (SELECT 1 FROM admin_password WHERE id=1 AND password_hash=?)").bind(hash),
  ]);
  return change.meta.changes ? sessionReply(request, db, await createAdminSession(db, hash, session)) : fail("setupExpired", 403);
}

async function sessionReply(request: Request, db: D1Database, issued: Issued) {
  if (!issued) return fail("setupExpired", 403);
  return reply(await stateFor(await accessFor(db, issued.tokenHash, request)), 200, issued.cookie);
}
