import { isAdminSession, readPasswordSetup } from "./admin-session";
import type { AccountRole, Role } from "./roles";
import { digest } from "./store";

export type Access = {role: Role; student: string; accountId?: string; name?: string; passwordSetup?: {role: AccountRole | "administrator"; login?: string}};

export const studentSubjectSql = "COALESCE(legacy_student, 'account:' || id)";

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
    const account = await db.prepare(`SELECT a.id, a.name, a.role,
      CASE WHEN a.role='student' THEN COALESCE(a.legacy_student, 'account:' || a.id) END AS student
      FROM role_sessions s JOIN role_accounts a ON a.id=s.account_id
      WHERE s.token_hash=? AND s.expires_at>? AND a.active=1 AND a.password_hash IS NOT NULL`)
      .bind(session, Date.now()).first<{id: string; name: string; role: AccountRole; student: string | null}>();
    if (account) return { role: account.role, student: account.student ?? "", accountId: account.id, name: account.name };
    const setup = await readPasswordSetup(db, session);
    if (setup) return { role: "guest", student: "", passwordSetup: { role: setup.role, login: setup.accountId ?? undefined } };
  }
  return guestAccess(db, request);
}

export async function linkLegacyStudent(db: D1Database, accountId: string, code: string) {
  const student = await legacySubject(code);
  if (!student) return false;

  const result = await db.prepare(`UPDATE OR IGNORE role_accounts SET legacy_student=?1
    WHERE id=?2 AND active=1 AND role='student'
    AND (legacy_student IS NULL OR legacy_student=?1)
    AND EXISTS (SELECT 1 FROM club_requests WHERE student=?1)
    AND NOT EXISTS (SELECT 1 FROM club_requests WHERE student='account:' || ?2)
    AND NOT EXISTS (SELECT 1 FROM enrollments WHERE user_id='account:' || ?2)`)
    .bind(student, accountId).run();
  return Boolean(result.meta.changes);
}
