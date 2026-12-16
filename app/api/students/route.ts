import { z } from "zod";
import { fail, reply, validatePost } from "../../../lib/api";
import { getStore, activeSql } from "../../../lib/store";
import type { StudentSummary } from "../../../lib/roles";

const search = z.object({ query: z.string().trim().min(3).max(121) });

// SQLite's built-in lower() does not fold Cyrillic characters.
function normalize(text: string) {
  return text.normalize("NFC").trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
}

export async function POST(request: Request) {
  const invalid = validatePost(request);
  if (invalid) return invalid;
  const input = search.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("invalid");
  const query = normalize(input.data.query);
  if (!query.includes(" ")) return fail("invalid");

  const db = await getStore();
  // Use current enrollments, including those created before guest registration.
  // Keep separate pupils with identical names distinct, without exposing their IDs.
  const { results } = await db.prepare(`
    SELECT r.name, r.surname, json_group_array(e.club_id) AS clubs
    FROM enrollments e
    JOIN club_requests r ON r.rowid = (
      SELECT rowid FROM club_requests
      WHERE student=e.user_id AND kind='join' AND status='approved'
      ORDER BY created DESC, rowid DESC LIMIT 1
    )
    WHERE e.club_id IN (${activeSql})
    GROUP BY e.user_id
  `).all<{name: string; surname: string; clubs: string}>();

  const students: StudentSummary[] = [];
  for (const {name, surname, clubs} of results) {
    if (normalize(name + " " + surname) === query || normalize(surname + " " + name) === query) {
      students.push({name, surname, clubs: JSON.parse(clubs)});
    }
  }
  return reply({ students });
}
