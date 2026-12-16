"use client";
import {useState,useEffect,useRef,useCallback} from "react";
import {useSmoothWheel} from "./use-smooth-wheel";
import {useTheme} from "next-themes";
import {Layers3,LayoutGrid,ClipboardList,Sun,Moon,Globe2,Search,CalendarDays,Clock3,SlidersHorizontal,X,ShieldCheck,Check,UsersRound,GraduationCap,UserRound,Phone} from "lucide-react";
import {categories,days,fullDays,dayList,type Category,type Club,type Lang,type State} from "../lib/clubs";
import {Badge,icons,Modal,type Ui} from "./ui";
import {Detail,MyClubs} from "./student";
import Admin from "./admin-panel";
import StudentDirectory from "./student-directory";
import Contacts from "./contacts";
import {AccountPanel,ParentPanel,TeacherPanel} from "./role-panels";

type View="catalog"|"mine"|"admin"|"account"|"family"|"attendance"|"contacts"|"students";
const getView=():View=>{const p=new URLSearchParams(window.location.search).get("panel");return p==="admin"||p==="mine"||p==="account"||p==="family"||p==="attendance"||p==="contacts"||p==="students"?p:"catalog"};
const read=(key:string)=>{try{return localStorage.getItem(key)||""}catch{return ""}};
const save=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{}};
const adminRefreshMs=1000;
const regularRefreshMs=25000;
async function loadState(key:string){const r=await fetch("/api/clubs",{headers:key?{"x-clubhub-code":key}:{},cache:"no-store"});if(!r.ok)throw Error("network");return await r.json() as State}
function Brand(){return <span className="brand"><span className="brand-mark"><Layers3/></span><b>CLUB<span>HUB</span></b></span>}
function Card({c,lang,open}:{c:Club;lang:Lang;open:()=>void}){
 return <article className="course"><button onClick={open} className="course-button" aria-label={c.title[lang]}><div className="cover"><img src={"/media/"+c.id+".webp"} alt="" loading="lazy"/><Badge cat={c.category} lang={lang}/></div><div className="course-copy"><h3>{c.title[lang]}</h3><p><GraduationCap/>{c.teacher}</p><p><CalendarDays/>{dayList(c.days,lang)}<i/>{c.start}–{c.end}</p><div className="course-base"><span><UsersRound size={15}/>{lang==="ru"?"Свободно":"Бош орун"} · {c.free}</span><strong>{lang==="ru"?"Подробнее":"Кененирээк"}</strong></div></div></button></article>;
}
export default function ClubHub({initial}:{initial:State}){
 const [state,setState]=useState(initial),[lang,setLang]=useState<Lang>("ru"),[view,setView]=useState<View>("catalog"),[active,setActive]=useState(""),[modal,setModal]=useState<"detail"|"filters"|null>(null);
 useSmoothWheel(!modal && (view==="catalog" || view==="students"));
 const [query,setQuery]=useState(""),[cat,setCat]=useState<Category|"all">("all"),[day,setDay]=useState(-1),[free,setFree]=useState(false);
 const [error,setError]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[studentCode,setCode]=useState(""),[mounted,setMounted]=useState(false);
 const seq=useRef(0),codeRef=useRef(""),locked=useRef(false),catalogRef=useRef<HTMLElement>(null);
 const {resolvedTheme,setTheme}=useTheme();
 const t=(ru:string,ky:string)=>lang==="ru"?ru:ky;
 function changeCode(value:string){seq.current++;codeRef.current=value;setCode(value);save("clubhub-personal",value)}
 const refresh=useCallback(async()=>{
   if(locked.current)return;const id=++seq.current;
   try{const updated=await loadState(codeRef.current);if(id===seq.current&&!locked.current)setState(updated)}catch{}
 },[]);
 useEffect(()=>{
   setMounted(true);setView(getView());const loc=read("clubhub-lang")==="ky"?"ky":"ru";setLang(loc);document.documentElement.lang=loc;
   codeRef.current=read("clubhub-personal");setCode(codeRef.current);void refresh();
   function back(){setView(getView());setModal(null);setError("")}
   function resume(){if(!document.hidden)void refresh()}
   window.addEventListener("popstate",back);window.addEventListener("focus",resume);document.addEventListener("visibilitychange",resume);
   return()=>{seq.current++;window.removeEventListener("popstate",back);window.removeEventListener("focus",resume);document.removeEventListener("visibilitychange",resume)}
 },[refresh]);
 useEffect(()=>{
   const delay=view==="admin"&&state.admin?adminRefreshMs:regularRefreshMs;
   let stopped=false;
   let timer=setTimeout(poll,delay);
   async function poll(){
     if(stopped)return;
     if(!document.hidden)await refresh();
     if(!stopped)timer=setTimeout(poll,delay);
   }
   return()=>{stopped=true;clearTimeout(timer)};
 },[refresh,view,state.admin]);
 useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(""),5000);return()=>clearTimeout(id)},[notice]);
 function navigate(v:View){setModal(null);setError("");setView(v);const url=new URL(window.location.href);if(v==="catalog")url.searchParams.delete("panel");else url.searchParams.set("panel",v);history.pushState(null,"",url);window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});void refresh()}
 function language(v:Lang){setLang(v);document.documentElement.lang=v;save("clubhub-lang",v)}
 function select(id:string){setActive(id);setError("");setModal("detail")}
 function browse(){if(view!=="catalog")navigate("catalog");requestAnimationFrame(()=>catalogRef.current?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"}))}
 function clearFilters(){setCat("all");setDay(-1);setFree(false);setQuery("")}
 async function mutate(body:Record<string,unknown>){
   if(locked.current)return false;locked.current=true;seq.current++;setBusy(true);setError("");
   try{
     const r=await fetch("/api/clubs",{method:"POST",headers:{"Content-Type":"application/json","x-clubhub-code":codeRef.current},body:JSON.stringify(body)});
     const data=await r.json() as State|{error:string;state?:State};
     if("error" in data){if(data.state)setState(data.state);else if(r.status===409)setState(await loadState(codeRef.current));setError(data.error);return false}
     setState(data);
     if(body.action==="passwordLogin")navigate(data.role==="parent"?"family":data.role==="teacher"?"attendance":"mine");
     if(body.action==="setInitialPassword"&&data.admin)navigate("admin");
     if(body.action==="roleLogout")navigate("account");
     if(body.action==="linkLegacy")changeCode("");
     setNotice(body.action==="adminLogin"||body.action==="adminLogout"||body.action==="roleLogin"||body.action==="roleLogout"||body.action==="passwordLogin"||body.action==="setInitialPassword"||body.action==="linkLegacy"?"":body.action==="apply"?"sent":body.action==="withdraw"?"withdrawn":body.action==="edit"?"saved":"done");return true;
   }catch{setError("network");return false}finally{locked.current=false;setBusy(false)}
 }
 async function restore(key:string){
   if(locked.current)return false;locked.current=true;seq.current++;setBusy(true);setError("");
   try{const result=await loadState(key);if(!result.mine.length){setError("restore");return false}changeCode(key);setState(result);return true}
   catch{setError("network");return false}finally{locked.current=false;setBusy(false)}
 }
 const ui:Ui={state,lang,t,busy,mutate,error};
 const roleView=state.role==="parent"?"family":state.role==="teacher"?"attendance":state.admin?"admin":"mine";
 const roleLabel=state.role==="parent"?t("Мои дети","Менин балдарым"):state.role==="teacher"?t("Посещаемость","Катышуу"):state.admin?t("Администратор","Администратор"):t("Мои заявки","Өтүнмөлөрүм");
 const selected=state.clubs.find(c=>c.id===active),featured=state.clubs.find(c=>c.id==="table")!;
 const results=state.clubs.filter(c=>(cat==="all"||c.category===cat)&&(day<0||c.days&(1<<day))&&(!free||c.free>0)&&[c.title.ru,c.title.ky,c.teacher].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 function close(){if(!locked.current){setModal(null);setError("")}}
 const noticeText=notice==="sent"?t("Заявка передана на рассмотрение.","Өтүнмө кароого берилди."):notice==="saved"?t("Расписание сохранено.","Жадыбал сакталды."):notice==="withdrawn"?t("Заявка отозвана.","Өтүнмө кайтарылды."):t("Изменения сохранены.","Өзгөртүүлөр сакталды.");
 return <>
 <header className="top"><div className="shell header-inner"><button className="brand-button" aria-label="CLUBHUB" onClick={()=>navigate("catalog")}><Brand/></button>
 <nav aria-label={t("Навигация","Багыттоо")}><button aria-current={view==="catalog"?"page":undefined} onClick={()=>navigate("catalog")}><LayoutGrid/>{t("Каталог","Каталог")}</button><button aria-current={view===roleView?"page":undefined} onClick={()=>navigate(roleView)}><ClipboardList/>{roleLabel}</button><button aria-current={view==="students"?"page":undefined} onClick={()=>navigate("students")}><UsersRound/>{t("Ученики","Окуучулар")}</button><button aria-current={view==="contacts"?"page":undefined} onClick={()=>navigate("contacts")}><Phone/>{t("Контакты","Байланыш")}</button></nav>
 <div className="preferences"><div className="language"><Globe2 size={15}/>{(["ru","ky"] as const).map(l=><button key={l} aria-label={l==="ru"?"Русский":"Кыргызча"} aria-pressed={lang===l} onClick={()=>language(l)}>{l==="ru"?"РУ":"КЫР"}</button>)}</div>
 <button className="icon-button theme-button" aria-label={mounted&&resolvedTheme==="dark"?t("Включить светлую тему","Жарык теманы күйгүзүү"):t("Включить тёмную тему","Караңгы теманы күйгүзүү")} onClick={()=>setTheme(resolvedTheme==="dark"?"light":"dark")}>{mounted&&resolvedTheme==="dark"?<Sun/>:<Moon/>}</button><button className="icon-button" aria-label={state.role==="guest"?t("Вход в ClubHub","ClubHub сайтына кирүү"):t("Профиль","Профиль")} aria-current={view==="account"?"page":undefined} onClick={()=>navigate("account")}><UserRound size={18}/></button></div></div></header>
 <main className="shell">{view==="catalog"?<>
 <section className="hero"><div className="space-stars hero-stars" aria-hidden="true"/><div className="hero-copy"><div className="hero-tag"><span/> {t("Школьные кружки","Мектеп ийримдери")}</div><h1>{t("Найди свой","Өз ийримиңди")} <em>{t("кружок.","тап.")}</em></h1>
 <p>{t("Выбери занятие по интересам и проверь расписание.","Кызыгууңа жараша ийрим танда жана жадыбалын кара.")}</p>
 <button className="hero-cta" onClick={browse}><LayoutGrid size={17}/>{t("Выбрать кружок","Ийрим тандоо")}</button></div>
 <div className="hero-visual"><div className="halo"/><div className="orbit"/><button className="poster back" onClick={()=>select("chess")} aria-label={t("Открыть шахматы","Шахматты ачуу")}><img alt="" src="/media/chess.webp"/><span>{t("Шахматы","Шахмат")}</span></button><button className="poster front" onClick={()=>select("table")} aria-label={featured.title[lang]}><img alt="" src="/media/hero-clubs.webp"/><span><b>{featured.title[lang]}</b><small><Clock3 size={13}/>{dayList(featured.days,lang)} · {featured.start}</small></span></button><div className="starburst" aria-hidden="true">✳</div></div></section>
 <section className="catalog" ref={catalogRef}><div className="section-head"><h2>{t("Каталог кружков","Ийримдер каталогу")} <small>{state.clubs.length}</small></h2><label className="search"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label={t("Поиск кружка","Ийримди издөө")} placeholder={t("Найти кружок","Ийримди табуу")}/></label></div>
 <div className="filter-row"><div className="chips">{(["all","sport","language","strategy"] as const).map(k=>{const I=k==="all"?LayoutGrid:icons[k];return <button key={k} aria-pressed={cat===k} onClick={()=>setCat(k)}><I size={15}/>{k==="all"?t("Все кружки","Бардык ийримдер"):categories[k][lang]}</button>})}</div><button className="secondary filter" onClick={()=>setModal("filters")}><SlidersHorizontal size={16}/>{t("Фильтры","Чыпкалар")}{day>=0||free?" · "+(Number(day>=0)+Number(free)):""}</button></div>
 {(day>=0||free)&&<div className="active-filters">{day>=0&&<button onClick={()=>setDay(-1)}>{fullDays[lang][day]} <X size={14}/></button>}{free&&<button onClick={()=>setFree(false)}>{t("Есть места","Бош орун бар")} <X size={14}/></button>}</div>}
 {results.length?<div className="catalog-grid">{results.map(c=><Card key={c.id} c={c} lang={lang} open={()=>select(c.id)}/>)}</div>:<div className="empty"><Search/><h2>{t("Ничего не найдено","Эч нерсе табылган жок")}</h2><button className="secondary" onClick={clearFilters}>{t("Сбросить поиск и фильтры","Издөөнү жана чыпкаларды тазалоо")}</button></div>}</section></>:
 view==="admin"?<Admin ui={ui} openContacts={()=>navigate("contacts")}/>:view==="students"?<section className="workspace"><div className="page-heading"><h1>{t("Поиск ученика","Окуучуну издөө")}</h1></div><StudentDirectory ui={ui} publicView/></section>:view==="contacts"?<Contacts ui={ui}/>:view==="family"&&state.role==="parent"?<ParentPanel ui={ui}/>:view==="attendance"&&state.role==="teacher"?<TeacherPanel ui={ui}/>:view==="mine"&&(state.role==="student"||state.role==="guest")?<MyClubs ui={ui} studentCode={studentCode} restore={restore} switchStudent={()=>{changeCode("");setState({...state,mine:[],clubs:state.clubs.map(c=>({...c,enrolled:false}))});setError("");void refresh()}} select={select} browse={browse} signIn={()=>navigate("account")}/>:<AccountPanel ui={ui} browse={()=>navigate("catalog")} openAdmin={()=>navigate("admin")}/>}</main>
 <footer className="shell"><span><b>CLUBHUB</b>{t("Расписание и преподаватели даны для примера","Жадыбал жана мугалимдер мисал катары берилди")}</span><button onClick={()=>navigate("admin")}><ShieldCheck size={16}/>{t("Администратор","Администратор")}</button></footer>
 {modal==="detail"&&selected&&<Modal t={t} title={selected.title[lang]} close={close}><Detail key={selected.id} ui={ui} c={selected} finish={()=>navigate("mine")} signIn={()=>navigate("account")}/></Modal>}
 {modal==="filters"&&<Modal t={t} close={close} title={t("Фильтры","Чыпкалар")}><div className="modal-body"><label>{t("День занятия","Сабак күнү")}<select value={day} onChange={e=>setDay(Number(e.target.value))}><option value={-1}>{t("Любой день","Каалаган күн")}</option>{days[lang].map((d,i)=><option value={i} key={d}>{fullDays[lang][i]}</option>)}</select></label><label className="check"><input type="checkbox" checked={free} onChange={e=>setFree(e.target.checked)}/>{t("Только со свободными местами","Бош орду барлар гана")}</label><button className="primary block" onClick={close}>{t("Показать кружки","Ийримдерди көрсөтүү")} ({results.length})</button></div></Modal>}
 {notice&&<div role="status" className="toast"><Check/>{noticeText}<button aria-label={t("Закрыть","Жабуу")} onClick={()=>setNotice("")}><X size={15}/></button></div>}</>;
}
