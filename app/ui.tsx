"use client";
import {Dialog} from "radix-ui";
import {X, Trophy, Languages, Puzzle, CalendarDays, Clock3, UsersRound, MapPin, GraduationCap} from "lucide-react";
import {categories,dayList,type Club,type Lang,type Category,type State,type Status} from "../lib/clubs";
export type T=(ru:string,ky:string)=>string;
export type Mutate=(body:Record<string,unknown>)=>Promise<boolean>;
export type Ui={lang:Lang;t:T;state:State;busy:boolean;mutate:Mutate;error:string};
export const icons={sport:Trophy,language:Languages,strategy:Puzzle};
export function Badge({cat,lang}:{cat:Category;lang:Lang}){const Icon=icons[cat];return <span className={"badge "+cat}><Icon size={14}/>{categories[cat][lang]}</span>;}
export function StatusTag({status,t}:{status:Status;t:T}){
 const labels={pending:t("На рассмотрении","Каралууда"),approved:t("Одобрена","Жактырылды"),rejected:t("Отклонена","Четке кагылды"),withdrawn:t("Отозвана","Кайтарылды")};
 return <span className={"status "+status}>{labels[status]}</span>;
}
export function Modal({title,close,t,children,wide=false}:{title:string;close:()=>void;t:T;children:React.ReactNode;wide?:boolean}){
 return <Dialog.Root open onOpenChange={up=>{if(!up)close();}}><Dialog.Portal><Dialog.Overlay className="overlay"/><Dialog.Content aria-describedby={undefined} className={"modal "+(wide?"big":"")}><div className="modal-head"><Dialog.Title>{title}</Dialog.Title><Dialog.Close aria-label={t("Закрыть","Жабуу")} className="icon-button"><X size={20}/></Dialog.Close></div>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>;
}
export function Facts({club:c,lang,t}:{club:Club;lang:Lang;t:T}){
 const rows=[[GraduationCap,t("Преподаватель","Мугалим"),c.teacher],[MapPin,t("Место","Өтүүчү жер"),c.room[lang]],[CalendarDays,t("Дни","Күндөрү"),dayList(c.days,lang)],[Clock3,t("Время","Убактысы"),c.start+"–"+c.end],[UsersRound,t("Свободные места","Бош орундар"),c.free+" / "+c.capacity]] as const;
 return <dl className="facts">{rows.map(([Icon,k,v])=><div key={k}><dt><Icon size={16}/>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
export function errorText(code:string,t:T){
 const labels:Record<string,string>={badCredentials:t("Проверь данные для входа.","Кирүү маалыматын текшер."),loginRate:t("Слишком много попыток. Попробуй через 10 минут.","Аракеттер өтө көп. 10 мүнөттөн кийин кайра аракет кыл."),setupExpired:t("Время для настройки пароля истекло. Войди по коду ещё раз.","Сырсөз коюу мөөнөтү бүттү. Код менен кайра кир."),newPassword:t("Придумай новый пароль, отличный от одноразового кода.","Бир жолку коддон айырмаланган жаңы сырсөз түз."),studentOnly:t("Войди как ученик, чтобы отправить или отозвать заявку.","Өтүнмө берүү же кайтарып алуу үчүн окуучу катары кир."),roleCode:t("Код недействителен или уже использован.","Код жараксыз же мурда колдонулган."),legacyLink:t("Не удалось перенести заявки. Проверь старый код. Перенос доступен до первой новой заявки.","Өтүнмөлөрдү өткөрүү мүмкүн болгон жок. Мурунку кодду текшер. Өткөрүү жаңы өтүнмөгө чейин жеткиликтүү."),accountAssignment:t("Выбери хотя бы одного ученика или один кружок для этой роли.","Бул роль үчүн жок дегенде бир окуучуну же бир ийримди танда."),contactNumber:t("Введи номер в международном формате, начиная с + и кода страны.","Номерди + жана өлкө коду менен эл аралык форматта киргиз."),rosterChanged:t("Список учеников изменился. Заново открой занятие.","Окуучулардын тизмеси өзгөрдү. Сабакты кайра ач."),reason:t("Укажи причину отмены.","Чыгуу себебин жаз."),invalid:t("Проверь поля формы.","Формадагы маалыматты текшер."),code:t("Проверь личный код.","Жеке кодду текшер."),badKey:t("Код администратора не подошёл.","Администратордун коду туура эмес."),forbidden:t("У этой роли нет доступа к действию.","Бул ролдо аракетти аткаруу укугу жок."),notEligible:t("Заявка недоступна. Проверь места, пересечения и свои заявки.","Өтүнмө берилбейт. Бош орундарды, убакытты жана өтүнмөлөрүңдү текшер."),processed:t("Эта заявка уже обработана.","Бул өтүнмө каралып бүттү."),time:t("Окончание должно быть позже начала.","Аяктоо убактысы башталыштан кийин болушу керек."),editConflict:t("Изменение создаёт пересечение у ученика или в группе слишком мало мест.","Өзгөртүү окуучунун сабагына дал келет же топто орун жетишсиз."),reviewConflict:t("Место уже занято или расписание пересекается. Заявка остаётся на рассмотрении.","Орун бош эмес же сабактардын убактысы дал келет. Өтүнмө кароодо калды."),restore:t("По этому коду заявок не найдено.","Бул код менен өтүнмө табылган жок.")};
 return code?(labels[code]||t("Не удалось выполнить действие. Попробуй ещё раз.","Аракет аткарылган жок. Кайра аракет кыл.")):"";
}
export function ErrorLine({error,t}:{error:string;t:T}){return error?<p role="alert" className="warning">{errorText(error,t)}</p>:null;}
