import { z } from "zod";
import { accessFor } from "../../../lib/access";
import { readSession } from "../../../lib/admin-session";
import { fail, reply, validatePost } from "../../../lib/api";
import { activeIds } from "../../../lib/clubs";
import { accountRoles, type Account, type ParentChild } from "../../../lib/roles";
import { digest, getStore } from "../../../lib/store";

const accountId = z.string().uuid();
const create = z.object({
  action: z.literal("create"),
  role: z.enum(accountRoles),
  name: z.string().trim().min(1).max(100),
  children: z.array(accountId).max(40),
  clubs: z.array(z.string().refine(id => activeIds.includes(id))).max(activeIds.length),
});
const schema = z.discriminatedUnion("action", [
  create,
  z.object({ action: z.literal("rotate"), id: accountId }),
  z.object({ action: z.literal("disable"), id: accountId }),
]);
type AccountRow = Omit<Account, "active" | "password_set" | "child_ids" | "club_ids"> & {
  active: number; password_set: number; child_ids: string; club_ids: string;
};

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const db = await getStore();
  const access = await accessFor(db, await readSession(request), request);
  if (access.role === "administrator") {
    const { results } = await db.prepare(`SELECT a.id, a.name, a.role, a.active, a.password_hash IS NOT NULL AS password_set,
      (SELECT json_group_array(student_id) FROM parent_students WHERE parent_id=a.id) AS child_ids,
      (SELECT json_group_array(club_id) FROM teacher_clubs WHERE account_id=a.id) AS club_ids
      FROM role_accounts a ORDER BY a.active DESC, a.name COLLATE NOCASE, a.id`).all<AccountRow>();
    return reply({ accounts: results.map(a => ({ ...a, active: Boolean(a.active), password_set: Boolean(a.password_set), child_ids: JSON.parse(a.child_ids), club_ids: JSON.parse(a.club_ids) })) });
  }
  if (access.role === "parent") {
    const { results } = await db.prepare(`SELECT a.id, a.name,
      (SELECT json_group_array(club_id) FROM enrollments WHERE user_id=COALESCE(a.legacy_student, 'account:' || a.id)) AS clubs,
      (SELECT json_group_array(club) FROM club_requests
        WHERE student=COALESCE(a.legacy_student, 'account:' || a.id) AND kind='join' AND status='pending') AS pending
      FROM parent_students p JOIN role_accounts a ON a.id=p.student_id AND a.role='student'
      WHERE p.parent_id=? ORDER BY a.name COLLATE NOCASE, a.id`).bind(access.accountId).all<Omit<ParentChild, "clubs" | "pending"> & {clubs: string; pending: string}>();
    return reply({ children: results.map(child => ({ ...child, clubs: JSON.parse(child.clubs), pending: JSON.parse(child.pending) })) });
  }
  if (access.role === "teacher") {
    const { results } = await db.prepare("SELECT club_id FROM teacher_clubs WHERE account_id=? ORDER BY club_id")
      .bind(access.accountId).all<{club_id: string}>();
    return reply({ clubs: results.map(row => row.club_id) });
  }
  return fail("forbidden", 403);
}

export async function POST(request: Request) {
  const invalid = validatePost(request);
  if (invalid) return invalid;
  const db = await getStore();
  const access = await accessFor(db, await readSession(request), request);
  if (access.role !== "administrator") return fail("forbidden", 403);
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("invalid");
  const body = input.data;

  if (body.action === "disable" || body.action === "rotate") {
    const code = body.action === "rotate" ? newCode() : null;
    const change = code
      ? db.prepare("UPDATE role_accounts SET code_hash=?, password_hash=NULL WHERE id=? AND active=1").bind(await digest(code), body.id)
      : db.prepare("UPDATE role_accounts SET active=0 WHERE id=? AND active=1").bind(body.id);
    const [result] = await db.batch([
      change,
      db.prepare("DELETE FROM role_sessions WHERE account_id=?").bind(body.id),
      db.prepare("DELETE FROM password_setups WHERE account_id=?").bind(body.id),
    ]);
    return result.meta.changes ? reply({ code, login: body.id }) : fail("processed", 409);
  }

  const children = body.role === "parent" ? [...new Set(body.children)] : [];
  const clubs = body.role === "teacher" ? [...new Set(body.clubs)] : [];
  if ((body.role === "parent" && !children.length) || (body.role === "teacher" && !clubs.length)) return fail("accountAssignment");
  if (children.length) {
    const verified = await db.prepare(`SELECT COUNT(*) AS total FROM role_accounts
      WHERE role='student' AND active=1 AND id IN (SELECT value FROM json_each(?))`)
      .bind(JSON.stringify(children)).first<{total: number}>();
    if (verified?.total !== children.length) return fail("accountAssignment");
  }

  const id = crypto.randomUUID();
  const code = newCode();
  await db.batch([
    db.prepare("INSERT INTO role_accounts(id,name,role,code_hash) VALUES (?,?,?,?)").bind(id, body.name, body.role, await digest(code)),
    ...children.map(child => db.prepare("INSERT INTO parent_students(parent_id,student_id) VALUES (?,?)").bind(id, child)),
    ...clubs.map(club => db.prepare("INSERT INTO teacher_clubs(account_id,club_id) VALUES (?,?)").bind(id, club)),
  ]);
  return reply({ code, login: id }, 201);
}

function newCode() {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
}
