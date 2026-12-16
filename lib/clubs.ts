export type Lang="ru"|"ky";
export type Localized={ru:string;ky:string};
export const tr=(ru:string,ky:string):Localized=>({ru,ky});
export const categories={sport:tr("Спорт","Спорт"),strategy:tr("Интеллект","Интеллект"),language:tr("Языки","Тилдер")};
export type Category=keyof typeof categories;
export const days={ru:["Пн","Вт","Ср","Чт","Пт","Сб","Вс"],ky:["Дш","Шш","Шр","Бш","Жм","Иш","Жш"]};
export const fullDays={ru:["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"],ky:["Дүйшөмбү","Шейшемби","Шаршемби","Бейшемби","Жума","Ишемби","Жекшемби"]};
export const dayList=(mask:number,lang:Lang)=>days[lang].filter((_,i)=>mask&(1<<i)).join(" · ");
export type Schedule={days:number;start:string;end:string;capacity:number};
export type ClubDef=Schedule&{id:string;title:Localized;category:Category;description:Localized;room:Localized;teacher:string};
export const catalog:ClubDef[]=[
 {id:"table",title:tr("Настольный теннис","Стол тенниси"),category:"sport",description:tr("Разбираем подачу и приём мяча, играем в парах и проводим короткие турниры за школьным столом.","Топту оюнга киргизүүнү жана тосуп алууну үйрөнөбүз, жуп-жуп болуп ойноп, чакан мелдештерди өткөрөбүз."),room:tr("Спортивный зал","Спорт зал"),teacher:"Айбек Осмонов",days:10,start:"16:00",end:"17:00",capacity:12},
 {id:"chess",title:tr("Шахматы","Шахмат"),category:"strategy",description:tr("Решаем задачи, играем партии с часами и вместе разбираем интересные позиции.","Маселе чечип, саат менен шахмат ойнойбуз жана кызыктуу жүрүштөрдү чогуу талдайбыз."),room:tr("Кабинет 102","102-кабинет"),teacher:"Алина Токтосунова",days:5,start:"15:00",end:"16:00",capacity:12},
 {id:"english",title:tr("Английский кружок","Англис тили ийрими"),category:"language",description:tr("Обсуждаем фильмы, тренируем произношение и учимся вести разговор на английском.","Тасмаларды талкуулап, сөздөрдү туура айтууга жана англисче баарлашууга көнүгөбүз."),room:tr("Кабинет 204","204-кабинет"),teacher:"Анна Смирнова",days:10,start:"15:00",end:"16:00",capacity:8},
 {id:"chinese",title:tr("Курс китайского языка","Кытай тили курсу"),category:"language",description:tr("Знакомимся с тонами, пишем первые иероглифы и разыгрываем диалоги на бытовые темы.","Тондорду айырмалап, алгачкы иероглифтерди жазабыз жана күнүмдүк темаларда сүйлөшөбүз."),room:tr("Кабинет 206","206-кабинет"),teacher:"Аида Чен",days:18,start:"15:30",end:"16:30",capacity:10},
 {id:"arabic",title:tr("Курс арабского языка","Араб тили курсу"),category:"language",description:tr("Осваиваем арабское письмо, читаем короткие тексты и практикуем устную речь.","Араб жазмасын үйрөнүп, кыска тексттерди окуйбуз жана сүйлөө жөндөмүн өстүрөбүз."),room:tr("Кабинет 208","208-кабинет"),teacher:"Нурбек Алиев",days:12,start:"14:30",end:"15:30",capacity:10},
 {id:"judo",title:tr("Дзюдо","Дзюдо ийрими"),category:"sport",description:tr("Знакомимся с культурой дзюдо, развиваем координацию и учимся работать в паре на татами.","Дзюдонун маданияты менен таанышып, кыймылдын шайкештигин өнүктүрөбүз жана татамиде жуп менен машыгабыз."),room:tr("Зал единоборств","Күрөш залы"),teacher:"Тимур Садыков",days:21,start:"16:00",end:"17:00",capacity:10},
 {id:"football",title:tr("Футбол","Футбол"),category:"sport",description:tr("Отрабатываем пасы и командные комбинации. После разминки делимся на команды и играем матч.","Топ узатууну жана командалык ыкмаларды машыгабыз. Дене кызыткандан кийин командаларга бөлүнүп ойнойбуз."),room:tr("Школьный стадион","Мектеп стадиону"),teacher:"Алексей Волков",days:9,start:"16:00",end:"17:00",capacity:12},
 {id:"volleyball",title:tr("Волейбол","Волейбол"),category:"sport",description:tr("Учимся принимать подачу, передавать мяч и договариваться с командой у сетки.","Топ тосууну, пас берүүнү жана тордун жанында команда менен бирге ойноону үйрөнөбүз."),room:tr("Спортивный зал","Спорт зал"),teacher:"Бегайым Асанова",days:20,start:"17:00",end:"18:00",capacity:14}
];
export type Club=ClubDef&{free:number;enrolled:boolean};
export type RequestKind="join"|"leave";
export type Status="pending"|"approved"|"rejected"|"withdrawn";
export type Application={id:string;club:string;kind:RequestKind;status:Status;created:number;name:string;surname:string;grade:string;note:string};
export type State={clubs:Club[];mine:Application[];queue:Application[];admin:boolean;role:import("./roles").Role;accountName?:string;accountLogin?:string;passwordSetup?:{role:import("./roles").AccountRole|"administrator";login?:string}};
export function overlap(a:Schedule,b:Schedule){return a.start<b.end&&b.start<a.end ? a.days & b.days : 0;}
export const activeIds=catalog.map(c=>c.id);

