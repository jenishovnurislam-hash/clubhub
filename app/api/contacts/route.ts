import { z } from "zod";
import { readSession, isAdminSession } from "../../../lib/admin-session";
import { fail, reply, validatePost } from "../../../lib/api";
import { activeIds } from "../../../lib/clubs";
import type { Contact } from "../../../lib/roles";
import { getStore } from "../../../lib/store";

const phone = z.string().max(30).transform(value => value.trim().replace(/[\s().-]/g, ""))
  .refine(value => value === "" || /^\+[1-9]\d{6,14}$/.test(value));
const input = z.object({
  id: z.string().refine(id => id === "admin" || activeIds.includes(id)),
  phone,
  whatsapp: phone,
});
export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getStore();
  return reply((await db.prepare("SELECT id, phone, whatsapp FROM site_contacts").all<Contact>()).results);
}

export async function POST(request: Request) {
  const invalid = validatePost(request);
  if (invalid) return invalid;
  const db = await getStore();
  if (!await isAdminSession(db, await readSession(request))) return fail("forbidden", 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("contactNumber");
  const { id, phone, whatsapp } = parsed.data;
  if (phone || whatsapp) {
    await db.prepare(`INSERT INTO site_contacts(id,phone,whatsapp) VALUES (?,?,?)
      ON CONFLICT(id) DO UPDATE SET phone=excluded.phone, whatsapp=excluded.whatsapp`).bind(id, phone, whatsapp).run();
  } else {
    await db.prepare("DELETE FROM site_contacts WHERE id=?").bind(id).run();
  }
  return GET();
}
