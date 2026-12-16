import { z } from "zod";
import { isAdminSession, readSession } from "../../../lib/admin-session";
import { fail, reply, validatePost } from "../../../lib/api";
import { activeSql, getStore } from "../../../lib/store";
import { studentSearch, type StudentSummary } from "../../../lib/student-search";

export const dynamic = "force-dynamic";

const search = z.object({ query: z.string().trim().min(3).max(120) });
const limit = 50;

export async function POST(request: Request) {
  const invalid = validatePost(request);
  if (invalid) return invalid;
  const db = await getStore();
  if (!await isAdminSession(db, await readSession(request))) return fail("forbidden", 403);

  const input = search.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("invalid");

  // Pick each enrolled pupil's most recent approved request. Group by identity, not by name.
  const { results } = await db.prepare(`
    SELECT r.id, r.name, r.surname, r.grade, json_group_array(e.club_id) AS clubs
    FROM enrollments e
    JOIN club_requests r ON r.id = (
      SELECT id FROM club_requests
      WHERE student=e.user_id AND kind='join' AND status='approved'
      ORDER BY created DESC, rowid DESC LIMIT 1
    )
    WHERE e.club_id IN (${activeSql})
    GROUP BY e.user_id
    ORDER BY r.surname, r.name, r.id
  `).all<Omit<StudentSummary, "clubs"> & {clubs: string}>();
  const matches = studentSearch(input.data.query);
  const students = results.filter(({name, surname}) => matches(name, surname));
  return reply({
    students: students.slice(0, limit).map(row => ({...row, clubs: JSON.parse(row.clubs)})),
    truncated: students.length > limit,
  });
}
