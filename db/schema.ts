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

export const adminPassword = sqliteTable("admin_password", {
  id: integer("id").primaryKey(),
  passwordHash: text("password_hash").notNull(),
  setupDigest: text("setup_digest").notNull(),
});

export const roleAccounts = sqliteTable("role_accounts", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role", { enum: ["student", "teacher", "parent"] }).notNull(),
  codeHash: text("code_hash").notNull().unique(),
  passwordHash: text("password_hash"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  legacyStudent: text("legacy_student").unique(),
});
export const roleSessions = sqliteTable("role_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: text("account_id").notNull().references(() => roleAccounts.id),
  expiresAt: integer("expires_at").notNull(),
}, t => [index("role_sessions_expiry").on(t.expiresAt), index("role_sessions_account").on(t.accountId)]);
export const passwordSetups = sqliteTable("password_setups", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: text("account_id").references(() => roleAccounts.id),
  proof: text("proof").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, t => [index("password_setups_expiry").on(t.expiresAt), index("password_setups_account").on(t.accountId)]);
export const loginAttempts = sqliteTable("login_attempts", {
  bucket: text("bucket").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, t => [index("login_attempts_expiry").on(t.expiresAt)]);
export const teacherClubs = sqliteTable("teacher_clubs", {
  accountId: text("account_id").notNull().references(() => roleAccounts.id),
  clubId: text("club_id").notNull().references(() => clubs.id),
}, t => [primaryKey({ columns: [t.accountId, t.clubId] })]);
export const parentStudents = sqliteTable("parent_students", {
  parentId: text("parent_id").notNull().references(() => roleAccounts.id),
  studentId: text("student_id").notNull().references(() => roleAccounts.id),
}, t => [primaryKey({ columns: [t.parentId, t.studentId] })]);

export const siteContacts = sqliteTable("site_contacts", {
  id: text("id").primaryKey(),
  phone: text("phone").notNull(),
  whatsapp: text("whatsapp").notNull(),
});

export const applications=sqliteTable("club_requests",{
  id:text("id").primaryKey(), student:text("student").notNull(),
  club:text("club").notNull().references(()=>clubs.id),
  kind:text("kind").notNull(), status:text("status").notNull(),
  name:text("name").notNull(), surname:text("surname").notNull().default(""), grade:text("grade").notNull(),
  note:text("note").notNull(), created:integer("created").notNull()
},t=>[index("requests_student").on(t.student,t.created),index("requests_queue").on(t.status,t.created),
  uniqueIndex("requests_pending").on(t.student,t.club).where(sql`status='pending'`)]);

export const attendance = sqliteTable("attendance", {
  clubId: text("club_id").notNull().references(() => clubs.id),
  lessonDate: text("lesson_date").notNull(),
  student: text("student").notNull(),
  applicationId: text("application_id").notNull().references(() => applications.id),
  status: text("status", { enum: ["present", "absent"] }).notNull(),
}, t => [primaryKey({ columns: [t.clubId, t.lessonDate, t.student] })]);
