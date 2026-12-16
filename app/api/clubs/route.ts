import {z} from "zod";
import {getStore,stateFor,pupil,activeSql} from "../../../lib/store";
import {activeIds} from "../../../lib/clubs";
import {createAdminSession,endAdminSession,isAdminSession,readAdminSession,verifyAdminCode} from "../../../lib/admin-session";

export const dynamic="force-dynamic";
const reply=(data:unknown,status=200,cookie?:string)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie, x-clubhub-code",...(cookie?{"Set-Cookie":cookie}:{})}});
const fail=(error:string,status=400)=>reply({error},status);
const clubId=z.string().refine(v=>activeIds.includes(v));
const clock=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const form=z.discriminatedUnion("action",[
 z.object({action:z.literal("apply"),kind:z.enum(["join","leave"]),club:clubId,name:z.string().trim().min(1).max(60),surname:z.string().trim().min(1).max(60),grade:z.string().trim().min(1).max(15),note:z.string().trim().max(250).default("")}),
 z.object({action:z.literal("withdraw"),id:z.string().uuid()}),
 z.object({action:z.literal("review"),id:z.string().uuid(),decision:z.enum(["approved","rejected"])}),
 z.object({action:z.literal("adminLogin"),key:z.string().trim().min(1).max(128)}),
 z.object({action:z.literal("adminLogout")}),
 z.object({action:z.literal("edit"),id:clubId,days:z.number().int().min(1).max(127),start:clock,end:clock,capacity:z.number().int().min(1).max(500)})
]);
export async function GET(req:Request){
  const admin=await isAdminSession(await getStore(),await readAdminSession(req));
  return reply(await stateFor(admin,await pupil(req)));
}
const free="(SELECT count(*) FROM enrollments WHERE club_id=c.id)<c.capacity";
const enrolled="EXISTS(SELECT 1 FROM enrollments WHERE user_id=?1 AND club_id=c.id)";
const overlaps=`other.id IN (${activeSql}) AND (other.days & c.days)!=0 AND other.start<c.end AND c.start<other.end`;
const hasCollision=`EXISTS(SELECT 1 FROM enrollments e JOIN clubs other ON other.id=e.club_id WHERE e.user_id=?1 AND ${overlaps})`;
const pendingCollision=`EXISTS(SELECT 1 FROM club_requests p JOIN clubs other ON other.id=p.club WHERE p.student=?1 AND p.status='pending' AND p.kind='join' AND ${overlaps})`;
export async function POST(req:Request){
  const origin=req.headers.get("origin");
  if(origin&&origin!==new URL(req.url).origin)return fail("origin",403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return fail("invalid",415);
  const input=form.safeParse(await req.json().catch(()=>null));
  if(!input.success)return fail("invalid");
  const b=input.data,student=await pupil(req),db=await getStore(),session=await readAdminSession(req);
  if(b.action==="adminLogin"){
    const result=await verifyAdminCode(b.key);
    if(result==="unavailable")return fail("network",503);
    if(result==="invalid")return fail("badKey",403);
    const state=await stateFor(true,student);
    return reply(state,200,await createAdminSession(db,session));
  }
  if(b.action==="adminLogout")return reply(await stateFor(false,student),200,await endAdminSession(db,session));
  const admin=await isAdminSession(db,session);
  const done=async()=>reply(await stateFor(admin,student));
  if(b.action==="apply"){
    if(!student)return fail("code",400);
    // Identity details stay stable for a pupil's subsequent applications.
    if(b.kind==="leave"&&!b.note)return fail("reason");
    const identity=await db.prepare("SELECT name,surname,grade FROM club_requests WHERE student=? ORDER BY created,rowid LIMIT 1").bind(student).first<{name:string;surname:string;grade:string}>();
    const guard=b.kind==="leave"?enrolled:`NOT ${enrolled} AND ${free} AND NOT ${hasCollision} AND NOT ${pendingCollision}`;
    const result=await db.prepare(`INSERT OR IGNORE INTO club_requests(student,club,id,kind,status,name,grade,note,created,surname)
       SELECT ?1,c.id,?3,?4,'pending',?5,?6,?7,?8,?9 FROM clubs c WHERE c.id=?2 AND ${guard}`).
      bind(student,b.club,crypto.randomUUID(),b.kind,identity?.name??b.name,identity?.grade??b.grade,b.kind==="leave"?b.note:"",Date.now(),identity?.surname||b.surname).run();
    if(!result.meta.changes)return reply({error:"notEligible",state:await stateFor(admin,student)},409);
    return done();
  }
  if(b.action==="withdraw"){
    if(!student)return fail("code");
    const changed=await db.prepare("UPDATE club_requests SET status='withdrawn' WHERE id=? AND student=? AND status='pending'").bind(b.id,student).run();
    return changed.meta.changes?done():fail("processed",409);
  }
  if(!admin)return fail("forbidden",403);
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
