import { isAdminSession } from "./admin-session";
import type { AccountRole, Role } from "./roles";
import { digest } from "./store";

export type Access = {role: Role; student: string; accountId?: string; name?: string};

export async function legacySubject(code: string) {
  return /^[a-f0-9]{32}$/.test(code) ? "guest:" + await digest(code) : "";
}

export async function guestAccess(db: D1Database, request: Request): Promise<Access> {
  const student = await legacySubject(request.headers.get("x-clubhub-code") ?? "");
  const linked = student && await db.prepare("SELECT 1 FROM role_accounts WHERE legacy_student=?").bind(student).first();
  return { role: "guest", student: linked ? "" : student };
}

export async function accessFor(db: D1Database, session: string | null, request: Request): Promise<Access> {
  if (session) {
    if (await isAdminSession(db, session)) return { role: "administrator", student: "" };
    const account = await db.prepare(`SELECT a.id, a.name, a.role
      FROM role_sessions s JOIN role_accounts a ON a.id=s.account_id
      WHERE s.token_hash=? AND s.expires_at>? AND a.active=1 AND a.role='teacher'`)
      .bind(session, Date.now()).first<{id: string; name: string; role: AccountRole}>();
    if (account) return { role: account.role, student: "", accountId: account.id, name: account.name };
  }
  return guestAccess(db, request);
}
