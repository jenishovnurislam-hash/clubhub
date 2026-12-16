import { z } from "zod";
import { accessFor } from "../../../lib/access";
import { readSession } from "../../../lib/admin-session";
import { fail, reply, validatePost } from "../../../lib/api";
import { activeIds } from "../../../lib/clubs";
import { accountRoles, type Account } from "../../../lib/roles";
import { digest, getStore } from "../../../lib/store";

const accountId = z.string().uuid();
const create = z.object({
  action: z.literal("create"),
  role: z.enum(accountRoles),
  name: z.string().trim().min(1).max(100),
  clubs: z.array(z.string().refine(id => activeIds.includes(id))).max(activeIds.length),
});
const schema = z.discriminatedUnion("action", [
  create,
  z.object({ action: z.literal("rotate"), id: accountId }),
  z.object({ action: z.literal("disable"), id: accountId }),
]);
type AccountRow = Omit<Account, "active" | "club_ids"> & {
  active: number; club_ids: string;
};

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const db = await getStore();
  const access = await accessFor(db, await readSession(request), request);
  if (access.role === "administrator") {
    const { results } = await db.prepare(`SELECT a.id, a.name, a.role, a.active,
      (SELECT json_group_array(club_id) FROM teacher_clubs WHERE account_id=a.id) AS club_ids
      FROM role_accounts a WHERE a.role='teacher' ORDER BY a.active DESC, a.name COLLATE NOCASE, a.id`).all<AccountRow>();
    return reply({ accounts: results.map(a => ({ ...a, active: Boolean(a.active), club_ids: JSON.parse(a.club_ids) })) });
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
      ? db.prepare("UPDATE role_accounts SET code_hash=? WHERE id=? AND active=1 AND role='teacher'").bind(await digest(code), body.id)
      : db.prepare("UPDATE role_accounts SET active=0 WHERE id=? AND active=1 AND role='teacher'").bind(body.id);
    const [result] = await db.batch([change, db.prepare("DELETE FROM role_sessions WHERE account_id=?").bind(body.id)]);
    return result.meta.changes ? reply({ code }) : fail("processed", 409);
  }

  const clubs = [...new Set(body.clubs)];
  if (!clubs.length) return fail("accountAssignment");

  const id = crypto.randomUUID();
  const code = newCode();
  await db.batch([
    db.prepare("INSERT INTO role_accounts(id,name,role,code_hash) VALUES (?,?,?,?)").bind(id, body.name, body.role, await digest(code)),
    ...clubs.map(club => db.prepare("INSERT INTO teacher_clubs(account_id,club_id) VALUES (?,?)").bind(id, club)),
  ]);
  return reply({ code }, 201);
}

function newCode() {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
}
