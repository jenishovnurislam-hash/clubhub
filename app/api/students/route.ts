import { z } from "zod";
import { isAdminSession, readSession } from "../../../lib/admin-session";
import { fail, reply, validatePost } from "../../../lib/api";
import { activeSql, getStore } from "../../../lib/store";
import { gradeSearch, fullNameSearch, studentSearch, type StudentSummary } from "../../../lib/student-search";

export const dynamic = "force-dynamic";

const search = z.object({ query: z.string().trim().min(3).max(121), grade: z.string().trim().max(15).optional(), publicView: z.boolean().optional() });
const limit = 50;

export async function POST(request: Request) {
  const invalid = validatePost(request);
  if (invalid) return invalid;
  const input = search.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("invalid");

  const db = await getStore();
  const admin = !input.data.publicView && await isAdminSession(db, await readSession(request));
  if (!admin && !/\S\s+\S/.test(input.data.query)) return fail("invalid");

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
  const matches = (admin ? studentSearch : fullNameSearch)(input.data.query);
  const inGrade = gradeSearch(input.data.grade);
  const students = results.filter(({name, surname, grade}) => inGrade(grade) && matches(name, surname));
  return reply({
    students: students.slice(0, limit).map(({name, surname, clubs, id, grade}) => ({
      name, surname, clubs: JSON.parse(clubs),
      ...(admin ? {id, grade} : {}),
    })),
    truncated: students.length > limit,
  });
}
