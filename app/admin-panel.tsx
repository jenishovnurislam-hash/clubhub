"use client";
import {useState} from "react";
import {Inbox,Settings2,ShieldCheck,Check,LogOut,UsersRound,Phone} from "lucide-react";
import {days,dayList} from "../lib/clubs";
import {ErrorLine,type Ui} from "./ui";
import {ManageAccounts} from "./role-panels";
export default function Admin({ui,openContacts}:{ui:Ui;openContacts:()=>void}){
 const {state,lang,t,mutate,busy,error}=ui,[view,setView]=useState<"queue"|"edit"|"accounts">("queue"),[key,setKey]=useState(""),[edit,setEdit]=useState({...state.clubs[0]});
 return <section className="workspace"><div className="page-heading"><span className="eyebrow"><ShieldCheck/>{t("Управление","Башкаруу")}</span><h1>{t("Кабинет администратора","Администратордун кабинети")}</h1></div>
 {!state.admin?<form className="panel narrow" onSubmit={async e=>{e.preventDefault();if(await mutate({action:"adminLogin",key}))setKey("");}}>
 <label>{t("Код администратора","Администратордун коду")}<input type="password" name="admin-code" autoComplete="current-password" required value={key} maxLength={128} onChange={e=>setKey(e.target.value)}/></label>
 <button className="primary" disabled={busy}>{t("Войти","Кирүү")}</button></form>:<>
 <div className="tabs"><button aria-pressed={view==="queue"} onClick={()=>setView("queue")}><Inbox/>{t("Заявки","Өтүнмөлөр")} ({state.queue.length})</button><button aria-pressed={view==="edit"} onClick={()=>setView("edit")}><Settings2/>{t("Расписание и места","Жадыбал жана орундар")}</button><button aria-pressed={view==="accounts"} onClick={()=>setView("accounts")}><UsersRound/>{t("Учётные записи","Аккаунттар")}</button><button onClick={openContacts}><Phone/>{t("Контакты","Байланыш")}</button></div>
 {view==="accounts"?<ManageAccounts ui={ui}/>:view==="queue"?state.queue.length?<div className="queue">{state.queue.map(r=>{const c=state.clubs.find(c=>c.id===r.club)!;return <article className="panel" key={r.id}><small className="status pending">{r.kind==="join"?t("Запись","Катталуу"):t("Отмена","Чыгуу")}</small><h3>{c.title[lang]}</h3><strong>{r.name} {r.surname} · {r.grade}</strong><p>{dayList(c.days,lang)} · {c.start}–{c.end}</p>{r.note&&<p className="note"><b>{t("Причина отмены","Чыгуу себеби")}</b> · {r.note}</p>}<div className="button-row"><button disabled={busy} className="primary" onClick={()=>mutate({action:"review",id:r.id,decision:"approved"})}><Check size={16}/>{t("Одобрить","Жактыруу")}</button><button disabled={busy} className="secondary" onClick={()=>mutate({action:"review",id:r.id,decision:"rejected"})}>{t("Отклонить","Четке кагуу")}</button></div></article>;})}</div>:<div className="empty"><Inbox/><h2>{t("Новых заявок нет","Жаңы өтүнмө жок")}</h2><p>{t("Здесь появятся запросы на запись и отмену.","Катталуу жана чыгуу өтүнмөлөрү ушул жерде көрүнөт.")}</p></div>:
 <form className="panel narrow" onSubmit={e=>{e.preventDefault();mutate({action:"edit",id:edit.id,days:edit.days,start:edit.start,end:edit.end,capacity:edit.capacity});}}><h2>{t("Изменить расписание","Жадыбалды өзгөртүү")}</h2>
 <label>{t("Кружок","Ийрим")}<select value={edit.id} onChange={e=>setEdit({...state.clubs.find(c=>c.id===e.target.value)!})}>{state.clubs.map(c=><option key={c.id} value={c.id}>{c.title[lang]}</option>)}</select></label>
 <fieldset><legend>{t("Дни занятий","Сабак күндөрү")}</legend><div className="days">{days[lang].map((d,i)=><button type="button" key={d} aria-pressed={Boolean(edit.days&(1<<i))} onClick={()=>setEdit({...edit,days:edit.days^(1<<i)})}>{d}</button>)}</div></fieldset>
 <div className="fields equal"><label>{t("Начало","Башталышы")}<input type="time" required value={edit.start} onChange={e=>setEdit({...edit,start:e.target.value})}/></label><label>{t("Окончание","Аякташы")}<input type="time" required value={edit.end} onChange={e=>setEdit({...edit,end:e.target.value})}/></label></div>
 <label>{t("Вместимость группы","Топтогу орундардын саны")}<input type="number" required min="1" max="500" value={edit.capacity||""} onChange={e=>setEdit({...edit,capacity:Number(e.target.value)})}/></label><button className="primary" disabled={busy||!edit.days}>{t("Сохранить изменения","Өзгөртүүлөрдү сактоо")}</button></form>}
 <button type="button" className="signout" disabled={busy} onClick={()=>mutate({action:"adminLogout"})}><LogOut size={16}/>{t("Выйти","Чыгуу")}</button></>}
 <ErrorLine error={error} t={t}/></section>;
}
