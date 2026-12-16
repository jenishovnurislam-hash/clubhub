export const accountRoles = ["teacher"] as const;
export type AccountRole = typeof accountRoles[number];
export type Role = AccountRole | "guest" | "administrator";

export type Account = {
  id: string;
  name: string;
  role: AccountRole;
  active: boolean;
  club_ids: string[];
};

export const attendanceStatuses = ["present", "absent"] as const;
export type AttendanceStatus = typeof attendanceStatuses[number];
export type AttendanceEntry = {id: string; name: string; surname: string; grade: string; status: AttendanceStatus | null};
export type StudentSummary = {name: string; surname: string; clubs: string[]};
export type Contact = {id: string; phone: string; whatsapp: string};

export function schoolDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Bishkek", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(date);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)?.value).join("-");
}
