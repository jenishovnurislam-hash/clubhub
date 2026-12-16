import {env} from "cloudflare:workers";
import {catalog, type State, type Application} from "./clubs";
import type {Access} from "./access";

let seeded=false;
export async function getStore(){
  const db=env.DB;
  if(!db)throw new Error("DB binding required");
  if(!seeded){
    await db.batch(catalog.map(c=>db.prepare("INSERT OR IGNORE INTO clubs (id,days,start,end,capacity) VALUES (?,?,?,?,?)").bind(c.id,c.days,c.start,c.end,c.capacity)));
    seeded=true;
  }
  return db;
}
// Only application-owned, constant identifiers are interpolated into SQL.
export const activeSql=catalog.map(c=>"'"+c.id+"'").join(",");
export async function digest(value:string){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
const fields="id,club,kind,status,name,surname,grade,note,created";
export async function stateFor({role,student,name,accountId,passwordSetup}:Access={role:"guest",student:""}):Promise<State>{
  const db=await getStore();
  const admin=role==="administrator";
  const results=await db.prepare(`SELECT c.*,c.capacity-(SELECT count(*) FROM enrollments WHERE club_id=c.id) AS free,
    EXISTS(SELECT 1 FROM enrollments WHERE club_id=c.id AND user_id=?) AS enrolled FROM clubs c WHERE c.id IN (${activeSql})`).bind(student).all<{id:string;days:number;start:string;end:string;capacity:number;free:number;enrolled:number}>();
  const mine=student?(await db.prepare(`SELECT ${fields} FROM club_requests WHERE student=? ORDER BY created DESC, rowid DESC LIMIT 100`).bind(student).all<Application>()).results:[];
  const queue=admin?(await db.prepare(`SELECT ${fields} FROM club_requests WHERE status='pending' ORDER BY created, rowid LIMIT 150`).all<Application>()).results:[];
  return {admin,role,accountName:name,accountLogin:accountId,passwordSetup,mine,queue,clubs:catalog.map(c=>{const row=results.results.find(r=>r.id===c.id)!;return {...c,...row,enrolled:!!row.enrolled};})};
}
