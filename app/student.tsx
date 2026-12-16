"use client";
import {useState} from "react";
import {CalendarDays,ClipboardList,Clock3,KeyRound,Check,Copy,TriangleAlert} from "lucide-react";
import {overlap,dayList,fullDays,type Club} from "../lib/clubs";
import {Badge,Facts,ErrorLine,StatusTag,type Ui} from "./ui";

export function Detail({ui,c,finish,signIn}:{ui:Ui;c:Club;finish:()=>void;signIn:()=>void}){
 const {lang,t,state,mutate,busy,error}=ui,[form,setForm]=useState(false);
 const previous=state.mine[0];
 const [name,setName]=useState(previous?.name||""),[surname,setSurname]=useState(previous?.surname||""),[grade,setGrade]=useState(previous?.grade||""),[note,setNote]=useState("");
 const pending=state.mine.find(r=>r.club===c.id&&r.status==="pending");
 const clashes=state.clubs.filter(other=>other.id!==c.id && overlap(c,other) && (other.enrolled||state.mine.some(r=>r.club===other.id&&r.status==="pending"&&r.kind==="join")));
 const join=!c.enrolled;
 const label=join?t("Подать заявку","Өтүнмө берүү"):t("Запросить отмену","Чыгууга өтүнмө берүү");
 return <><img className="detail-image" alt="" src={"/media/"+c.id+".webp"}/><div className="modal-body">
   <Badge cat={c.category} lang={lang}/><p>{c.description[lang]}</p><Facts club={c} lang={lang} t={t}/>
   {pending?<div className="info"><StatusTag status="pending" t={t}/><p>{pending.kind==="leave"?t("До одобрения отмены место остаётся за тобой.","Чыгуу жактырылганга чейин ордуң сакталат."):t("Заявка передана администратору на рассмотрение.","Өтүнмө администраторго кароого берилди.")}</p></div>:<>
   {join&&clashes.length>0&&<div className="warning" role="status"><strong><TriangleAlert size={16}/>{t("Время пересекается","Убактысы дал келет")}</strong>{clashes.map(o=><div key={o.id}>{o.title[lang]} · {dayList(overlap(c,o),lang)} · {o.start>c.start?o.start:c.start}–{o.end<c.end?o.end:c.end}</div>)}</div>}
   {join&&!c.free&&<p className="warning">{t("В группе пока нет свободных мест.","Бул топто азыр бош орун жок.")}</p>}
   {state.role!=="student"?state.role==="guest"&&<button className="primary block" onClick={signIn}>{t("Войти как ученик","Окуучу катары кирүү")}</button>:!form?<button className="primary block" disabled={join&&(!c.free||!!clashes.length)} onClick={()=>setForm(true)}>{label}</button>:<form onSubmit={async e=>{e.preventDefault();if(await mutate({action:"apply",club:c.id,kind:join?"join":"leave",name,surname,grade,note}))finish();}}>
     <h3>{join?t("Заявка на запись","Катталууга өтүнмө"):t("Заявка на отмену","Чыгууга өтүнмө")}</h3>
     <div className="fields"><label>{t("Курс","Курс")}<input value={c.title[lang]} readOnly/></label><label>{t("Класс","Класс")}<input required maxLength={15} value={grade} readOnly={!!previous} placeholder="8 А" onChange={e=>setGrade(e.target.value)}/></label></div>
     <div className="fields equal"><label>{t("Имя","Атың")}<input required maxLength={60} value={name} readOnly={!!previous} onChange={e=>setName(e.target.value)} autoComplete="given-name"/></label><label>{t("Фамилия","Фамилияң")}<input required maxLength={60} value={surname} readOnly={!!previous?.surname} onChange={e=>setSurname(e.target.value)} autoComplete="family-name"/></label></div>
     {!join&&<label>{t("Причина отмены","Чыгуу себеби")}<textarea required maxLength={250} value={note} onChange={e=>setNote(e.target.value)}/></label>}
     <p className="helper">{t("Ответ администратора появится в разделе «Мои заявки».","Администратордун жообу «Өтүнмөлөрүм» бөлүмүндө чыгат.")}</p>
     <button className="primary block" disabled={busy}>{t("Отправить заявку","Өтүнмөнү жөнөтүү")}</button></form>}</>}
   <ErrorLine error={error} t={t}/></div></>;
}
export function MyClubs({ui,studentCode,restore,switchStudent,select,browse,signIn}:{ui:Ui;studentCode:string;restore:(code:string)=>Promise<boolean>;switchStudent:()=>void;select:(id:string)=>void;browse:()=>void;signIn:()=>void}){
 const {state,t,lang,busy,mutate,error}=ui;
 const [saved,setSaved]=useState(""),[keyOpen,setKeyOpen]=useState(false),[copied,setCopied]=useState(false),[forget,setForget]=useState(false);
 const enrolled=state.clubs.filter(c=>c.enrolled);
 return <section className="workspace"><div className="page-heading"><span className="eyebrow"><ClipboardList/>{t("Личное пространство","Жеке бөлүм")}</span><h1>{t("Мои заявки","Өтүнмөлөрүм")}</h1><p>{t("Здесь появляются решения администратора и твоё расписание.","Администратордун чечимдери жана сенин жадыбалың ушул жерде көрсөтүлөт.")}</p></div>
 {state.role==="guest"&&state.mine.length>0&&<div className="keybox"><div><KeyRound/><strong>{t("Личный код","Жеке код")}</strong></div><p>{t("Сохрани его для другого устройства. Код открывает твои заявки.","Башка түзмөктөн кирүү үчүн сактап кой. Бул код өтүнмөлөрүңдү ачат.")}</p><button className="secondary" onClick={()=>setKeyOpen(!keyOpen)}>{keyOpen?t("Скрыть код","Кодду жашыруу"):t("Показать код","Кодду көрсөтүү")}</button>{keyOpen&&<div className="keyline"><code>{studentCode}</code><button className="icon-button" aria-label={t("Скопировать код","Кодду көчүрүү")} onClick={async()=>{try{await navigator.clipboard.writeText(studentCode);setCopied(true);}catch{setCopied(false);}}}>{copied?<Check/>:<Copy/>}</button></div>}</div>}
 <ErrorLine error={error} t={t}/>
 {!state.mine.length?<div className="empty"><ClipboardList/><h2>{t("Пока нет заявок","Азырынча өтүнмө жок")}</h2><p>{state.role==="guest"?t("Для новых заявок войди как ученик.","Жаңы өтүнмө берүү үчүн окуучу катары кир."):t("Выбери кружок и отправь первую заявку.","Ийрим тандап, биринчи өтүнмөңдү жөнөт.")}</p><button className="primary" onClick={state.role==="guest"?signIn:browse}>{state.role==="guest"?t("Войти как ученик","Окуучу катары кирүү"):t("Выбрать кружок","Ийрим тандоо")}</button></div>:
 <div className="records">{state.mine.map(r=>{const club=state.clubs.find(c=>c.id===r.club);if(!club)return null;return <article className="record" key={r.id}><img alt="" src={"/media/"+club.id+".webp"}/><div className="record-main"><small>{r.kind==="join"?t("Заявка на запись","Катталууга өтүнмө"):t("Заявка на отмену","Чыгууга өтүнмө")}</small><button className="text-title" onClick={()=>select(club.id)}>{club.title[lang]}</button><span>{new Intl.DateTimeFormat(lang==="ky"?"ky-KG":"ru-RU",{day:"numeric",month:"numeric",year:"numeric",timeZone:"Asia/Bishkek"}).format(new Date(r.created))}</span></div><div className="record-actions"><StatusTag status={r.status} t={t}/>{state.role==="student"&&r.status==="pending"&&<button className="link-button" disabled={busy} onClick={()=>mutate({action:"withdraw",id:r.id})}>{t("Отозвать заявку","Өтүнмөнү кайтаруу")}</button>}</div></article>;})}</div>}
 {enrolled.length>0&&<section className="subsection"><h2><CalendarDays/>{t("Моё расписание","Жадыбалым")}</h2>{fullDays[lang].map((d,i)=>{const list=enrolled.filter(c=>c.days&(1<<i)).sort((a,b)=>a.start.localeCompare(b.start));return list.length?<div className="day-group" key={d}><h3>{d}</h3>{list.map(c=><button key={c.id} className="session" onClick={()=>select(c.id)}><Clock3 size={16}/><b>{c.start}–{c.end}</b><span>{c.title[lang]}</span></button>)}</div>:null;})}</section>}
 {state.role==="guest"&&<details className="restore"><summary>{t("Открыть заявки по личному коду","Жеке код менен өтүнмөлөрдү ачуу")}</summary><form onSubmit={async e=>{e.preventDefault();if(await restore(saved.trim().toLowerCase())){setSaved("");setKeyOpen(false);setCopied(false);}}}><label>{t("Личный код из 32 знаков","32 белгиден турган жеке код")}<input value={saved} required pattern="[0-9a-fA-F]{32}" maxLength={32} onChange={e=>setSaved(e.target.value)}/></label><button disabled={busy} className="secondary">{t("Открыть заявки","Өтүнмөлөрдү ачуу")}</button></form></details>}
 {state.role==="guest"&&state.mine.length>0&&<div className="restore"><button className="link-button" onClick={()=>setForget(!forget)}>{t("Сменить ученика на этом устройстве","Бул түзмөктө окуучуну алмаштыруу")}</button>{forget&&<div><p>{t("Сначала сохрани личный код для доступа к этим заявкам.","Бул өтүнмөлөрдү кайра ачуу үчүн адегенде жеке кодуңду сакта.")}</p><button className="secondary" onClick={()=>{switchStudent();setForget(false);setKeyOpen(false);}}>{t("Код сохранён, сменить ученика","Код сакталды, окуучуну алмаштыруу")}</button></div>}</div>}
 </section>;
}
