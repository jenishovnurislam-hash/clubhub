import {z} from "zod";
import {getStore,stateFor,digest,activeSql} from "../../../lib/store";
import {activeIds} from "../../../lib/clubs";
import {createAdminSession,createRoleSession,endSession,readSession,verifyAdminCode} from "../../../lib/admin-session";
import {accessFor,guestAccess,linkLegacyStudent,studentSubjectSql} from "../../../lib/access";
import {reply,fail,validatePost} from "../../../lib/api";

export const dynamic="force-dynamic";
const clubId=z.string().refine(v=>activeIds.includes(v));
const clock=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const form=z.discriminatedUnion("action",[
 z.object({action:z.literal("apply"),kind:z.enum(["join","leave"]),club:clubId,name:z.string().trim().min(1).max(60),surname:z.string().trim().min(1).max(60),grade:z.string().trim().min(1).max(15),note:z.string().trim().max(250).default("")}),
 z.object({action:z.literal("withdraw"),id:z.string().uuid()}),
 z.object({action:z.literal("review"),id:z.string().uuid(),decision:z.enum(["approved","rejected"])}),
 z.object({action:z.literal("adminLogin"),key:z.string().trim().min(1).max(128)}),
 z.object({action:z.literal("adminLogout")}),
 z.object({action:z.literal("roleLogin"),key:z.string().trim().regex(/^[A-Za-z0-9_-]{32}$/)}),
 z.object({action:z.literal("roleLogout")}),
 z.object({action:z.literal("linkLegacy"),key:z.string().trim().toLowerCase().regex(/^[a-f0-9]{32}$/)}),
 z.object({action:z.literal("edit"),id:clubId,days:z.number().int().min(1).max(127),start:clock,end:clock,capacity:z.number().int().min(1).max(500)})
]);
export async function GET(req:Request){
  return reply(await stateFor(await accessFor(await getStore(),await readSession(req),req)));
}
const free="(SELECT count(*) FROM enrollments WHERE club_id=c.id)<c.capacity";
const enrolled="EXISTS(SELECT 1 FROM enrollments WHERE user_id=?1 AND club_id=c.id)";
const overlaps=`other.id IN (${activeSql}) AND (other.days & c.days)!=0 AND other.start<c.end AND c.start<other.end`;
const hasCollision=`EXISTS(SELECT 1 FROM enrollments e JOIN clubs other ON other.id=e.club_id WHERE e.user_id=?1 AND ${overlaps})`;
const pendingCollision=`EXISTS(SELECT 1 FROM club_requests p JOIN clubs other ON other.id=p.club WHERE p.student=?1 AND p.status='pending' AND p.kind='join' AND ${overlaps})`;
export async function POST(req:Request){
  const invalid=validatePost(req);
  if(invalid)return invalid;
  const input=form.safeParse(await req.json().catch(()=>null));
  if(!input.success)return fail("invalid");
  const b=input.data,db=await getStore(),session=await readSession(req);
  if(b.action==="adminLogin"){
    const result=await verifyAdminCode(b.key);
    if(result==="unavailable")return fail("network",503);
    if(result==="invalid")return fail("badKey",403);
    const state=await stateFor({role:"administrator",student:""});
    return reply(state,200,await createAdminSession(db,session));
  }
  if(b.action==="roleLogin"){
    const codeHash=await digest(b.key);
    const account=await db.prepare("SELECT id FROM role_accounts WHERE code_hash=? AND active=1").bind(codeHash).first<{id:string}>();
    if(!account)return fail("roleCode",403);
    const issued=await createRoleSession(db,account.id,codeHash,session);
    if(!issued)return fail("roleCode",403);
    return reply(await stateFor(await accessFor(db,issued.tokenHash,req)),200,issued.cookie);
  }
  if(b.action==="adminLogout"||b.action==="roleLogout")return reply(await stateFor(await guestAccess(db,req)),200,await endSession(db,session));
  const access=await accessFor(db,session,req);
  const {student,accountId}=access;
  const done=async()=>reply(await stateFor(access));
  if(b.action==="linkLegacy"){
    if(access.role!=="student"||!accountId)return fail("studentOnly",403);
    if(!await linkLegacyStudent(db,accountId,b.key))return fail("legacyLink",409);
    return reply(await stateFor(await accessFor(db,session,req)));
  }
  if(b.action==="apply"){
    if(access.role!=="student"||!accountId)return fail("studentOnly",403);
    // Identity details stay stable for a pupil's subsequent applications.
    if(b.kind==="leave"&&!b.note)return fail("reason");
    const identity=await db.prepare("SELECT name,surname,grade FROM club_requests WHERE student=? ORDER BY created,rowid LIMIT 1").bind(student).first<{name:string;surname:string;grade:string}>();
    const guard=b.kind==="leave"?enrolled:`NOT ${enrolled} AND ${free} AND NOT ${hasCollision} AND NOT ${pendingCollision}`;
    const result=await db.prepare(`INSERT OR IGNORE INTO club_requests(student,club,id,kind,status,name,grade,note,created,surname)
       SELECT ?1,c.id,?3,?4,'pending',?5,?6,?7,?8,?9 FROM clubs c WHERE c.id=?2 AND ${guard}
       AND EXISTS (SELECT 1 FROM role_accounts WHERE id=?10 AND active=1 AND ${studentSubjectSql}=?1)`).
      bind(student,b.club,crypto.randomUUID(),b.kind,identity?.name??b.name,identity?.grade??b.grade,b.kind==="leave"?b.note:"",Date.now(),identity?.surname||b.surname,accountId).run();
    if(!result.meta.changes)return reply({error:"notEligible",state:await stateFor(await accessFor(db,session,req))},409);
    return done();
  }
  if(b.action==="withdraw"){
    if(access.role!=="student")return fail("studentOnly",403);
    const changed=await db.prepare("UPDATE club_requests SET status='withdrawn' WHERE id=? AND student=? AND status='pending'").bind(b.id,student).run();
    return changed.meta.changes?done():fail("processed",409);
  }
  if(access.role!=="administrator")return fail("forbidden",403);
  if(b.action==="review"){
    const item=await db.prepare("SELECT student,club,kind,status FROM club_requests WHERE id=?").bind(b.id).first<{student:string;club:string;kind:string;status:string}>();
    if(!item||item.status!=="pending")return fail("processed",409);
    if(b.decision==="rejected"){
      const result=await db.prepare("UPDATE club_requests SET status='rejected' WHERE id=? AND status='pending'").bind(b.id).run();
      return result.meta.changes?done():fail("processed",409);
    }
    // D1 executes the seat change and decision atomically. Every delayed review rechecks the live timetable.
    const pending="EXISTS(SELECT 1 FROM club_requests WHERE id=?3 AND status='pending')";
    const modify=item.kind==="join"
      ? db.prepare(`INSERT OR IGNORE INTO enrollments(user_id,club_id) SELECT ?1,c.id FROM clubs c
          WHERE c.id=?2 AND ${pending} AND ${free} AND NOT ${hasCollision}`)
      : db.prepare(`DELETE FROM enrollments WHERE user_id=?1 AND club_id=?2 AND ${pending}`);
    const targetState=item.kind==="join"?"EXISTS":"NOT EXISTS";
    const [,result]=await db.batch([modify.bind(item.student,item.club,b.id),
      db.prepare(`UPDATE club_requests SET status='approved' WHERE id=? AND status='pending' AND ${targetState}
        (SELECT 1 FROM enrollments WHERE user_id=? AND club_id=?)`).bind(b.id,item.student,item.club)]);
    return result.meta.changes?done():fail("reviewConflict",409);
  }
  if(b.start>=b.end)return fail("time");
  const updated=await db.prepare(`UPDATE clubs SET days=?1,start=?2,end=?3,capacity=?4 WHERE id=?5
    AND (SELECT count(*) FROM enrollments WHERE club_id=?5)<=?4
    AND NOT EXISTS(SELECT 1 FROM enrollments a JOIN enrollments e ON a.user_id=e.user_id JOIN clubs other ON other.id=e.club_id
      WHERE a.club_id=?5 AND other.id<>?5 AND other.id IN (${activeSql}) AND (other.days & ?1)!=0 AND other.start<?3 AND ?2<other.end)`).
    bind(b.days,b.start,b.end,b.capacity,b.id).run();
  return updated.meta.changes?done():fail("editConflict",409);
}
