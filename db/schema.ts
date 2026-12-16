import { sqliteTable, text, integer, primaryKey, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import {sql} from "drizzle-orm";

export const clubs = sqliteTable("clubs", {
  id: text("id").primaryKey(), days: integer("days").notNull(), start: text("start").notNull(),
  end: text("end").notNull(), capacity: integer("capacity").notNull(),
});
export const enrollments = sqliteTable("enrollments", {
  user: text("user_id").notNull(), club: text("club_id").notNull().references(()=>clubs.id),
}, t => [primaryKey({columns:[t.user,t.club]}), index("enrollments_club").on(t.club)]);
export const admins = sqliteTable("admin_owner", {
  id: integer("id").primaryKey(), user: text("user_id").notNull(),
});
export const adminSessions = sqliteTable("admin_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  expiresAt: integer("expires_at").notNull(),
}, t => [index("admin_sessions_expiry").on(t.expiresAt)]);

export const applications=sqliteTable("club_requests",{
  id:text("id").primaryKey(), student:text("student").notNull(),
  club:text("club").notNull().references(()=>clubs.id),
  kind:text("kind").notNull(), status:text("status").notNull(),
  name:text("name").notNull(), surname:text("surname").notNull().default(""), grade:text("grade").notNull(),
  note:text("note").notNull(), created:integer("created").notNull()
},t=>[index("requests_student").on(t.student,t.created),index("requests_queue").on(t.status,t.created),
  uniqueIndex("requests_pending").on(t.student,t.club).where(sql`status='pending'`)]);
