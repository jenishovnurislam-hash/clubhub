import { z } from "zod";
import { accessFor } from "../../../lib/access";
import { readSession } from "../../../lib/admin-session";
import { fail, reply, validatePost } from "../../../lib/api";
import { activeIds } from "../../../lib/clubs";
import { attendanceStatuses, schoolDate, type AttendanceEntry } from "../../../lib/roles";
import { getStore } from "../../../lib/store";

const lesson = z.object({
  club: z.string().refine(value => activeIds.includes(value)),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const date = new Date(value + "T00:00:00Z");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= schoolDate();
  }),
});
const write = lesson.extend({
  entries: z.array(z.object({ id: z.string().uuid(), status: z.enum(attendanceStatuses) })).min(1).max(500)
    .refine(entries => new Set(entries.map(entry => entry.id)).size === entries.length),
});

export const dynamic = "force-dynamic";

const roster = `roster AS (
  SELECT e.user_id AS student,
    (SELECT r.id FROM club_requests r WHERE r.student=e.user_id AND r.club=e.club_id
      AND r.kind='join' AND r.status='approved' ORDER BY r.created DESC, r.rowid DESC LIMIT 1) AS application_id,
    NULL AS status
  FROM enrollments e WHERE e.club_id=?1 AND NOT EXISTS
    (SELECT 1 FROM attendance a WHERE a.club_id=?1 AND a.lesson_date=?2 AND a.student=e.user_id)
  UNION ALL
  SELECT student, application_id, status FROM attendance WHERE club_id=?1 AND lesson_date=?2
)`;

async function teacherClub(request: Request, club: string) {
  const db = await getStore();
  const access = await accessFor(db, await readSession(request), request);
  if (access.role !== "teacher" || !access.accountId) return null;
  const assigned = await db.prepare("SELECT 1 FROM teacher_clubs WHERE account_id=? AND club_id=?")
    .bind(access.accountId, club).first();
  return assigned ? { db, accountId: access.accountId } : null;
}

async function readRoster(db: D1Database, club: string, date: string) {
  const { results } = await db.prepare(`WITH ${roster}
    SELECT r.id, r.name, r.surname, r.grade, a.status FROM roster a JOIN club_requests r ON r.id=a.application_id
    ORDER BY r.surname COLLATE NOCASE, r.name COLLATE NOCASE, r.id`).bind(club, date).all<AttendanceEntry>();
  return reply({ entries: results });
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const input = lesson.safeParse({ club: query.get("club"), date: query.get("date") });
  if (!input.success) return fail("invalid");
  const { club, date } = input.data;
  const access = await teacherClub(request, club);
  return access ? readRoster(access.db, club, date) : fail("forbidden", 403);
}

export async function POST(request: Request) {
  const invalid = validatePost(request);
  if (invalid) return invalid;
  const input = write.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("invalid");
  const { club, date, entries } = input.data;
  const access = await teacherClub(request, club);
  if (!access) return fail("forbidden", 403);
  const result = await access.db.prepare(`WITH ${roster}, marks AS (
    SELECT r.student, r.application_id, json_extract(data.value,'$.status') AS status
    FROM json_each(?3) data JOIN roster r ON r.application_id=json_extract(data.value,'$.id')
  )
  INSERT INTO attendance(club_id, lesson_date, student, application_id, status)
  SELECT ?1, ?2, student, application_id, status FROM marks
  WHERE (SELECT COUNT(*) FROM marks)=json_array_length(?3) AND EXISTS (
    SELECT 1 FROM teacher_clubs t JOIN role_accounts a ON a.id=t.account_id
    WHERE t.account_id=?4 AND t.club_id=?1 AND a.active=1
  )
  ON CONFLICT(club_id, lesson_date, student) DO UPDATE SET status=excluded.status`)
    .bind(club, date, JSON.stringify(entries), access.accountId).run();
  if (result.meta.changes !== entries.length) return fail("rosterChanged", 409);
  return readRoster(access.db, club, date);
}
