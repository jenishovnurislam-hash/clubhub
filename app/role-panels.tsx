"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ClipboardCopy, LogOut } from "lucide-react";
import { dayList, type Club } from "../lib/clubs";
import { accountRoles, attendanceStatuses, minimumPasswordLength, schoolDate, type Account, type AccountRole, type AttendanceEntry, type AttendanceStatus, type ParentChild, type Role } from "../lib/roles";
import { ErrorLine, type T, type Ui } from "./ui";
import { studentSearch } from "../lib/student-search";

export function roleTitle(role: Role, t: T) {
  const labels: Record<Role, string> = {
    guest: t("Гость", "Конок"),
    student: t("Ученик", "Окуучу"),
    teacher: t("Учитель", "Мугалим"),
    parent: t("Родитель", "Ата-эне"),
    administrator: t("Администратор", "Администратор"),
  };
  return labels[role];
}

export async function requestData<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, body === undefined ? { cache: "no-store", signal } : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
    });
  } catch {
    throw new Error("network");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = typeof data === "object" && data !== null && "error" in data ? data.error : null;
    throw new Error(typeof error === "string" ? error : "network");
  }
  return data as T;
}

export function errorCode(error: unknown) {
  return error instanceof Error ? error.message : "network";
}

export function PasswordSetup({ ui }: {ui: Ui}) {
  const { t, state, mutate, busy } = ui;
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const login = state.passwordSetup?.login;

  return <form className="panel narrow credential-panel" onSubmit={async event => {
    event.preventDefault();
    if (password !== confirmation) { setMismatch(true); return; }
    setMismatch(false);
    if (await mutate({ action: "setInitialPassword", password })) { setPassword(""); setConfirmation(""); }
  }}>
    <h2>{t("Создай свой пароль", "Өз сырсөзүңдү түз")}</h2>
    <p>{t(`Используй не менее ${minimumPasswordLength} символов. Этот пароль понадобится при следующем входе.`, `Кеминде ${minimumPasswordLength} белги колдон. Кийинки кирүүдө бул сырсөз керек болот.`)}</p>
    {login && <label>{t("Твой логин", "Логиниң")}<input autoComplete="username" name="username" value={login} readOnly /></label>}
    <label>{t("Новый пароль", "Жаңы сырсөз")}<input name="new-password" type="password" required minLength={minimumPasswordLength} maxLength={128} autoComplete="new-password" value={password} onChange={event => { setPassword(event.target.value); setMismatch(false); }} /></label>
    <label>{t("Повтори пароль", "Сырсөздү кайтала")}<input name="confirm-password" type="password" required minLength={minimumPasswordLength} maxLength={128} autoComplete="new-password" value={confirmation} onChange={event => { setConfirmation(event.target.value); setMismatch(false); }} /></label>
    {mismatch && <p role="alert" className="warning">{t("Пароли не совпадают.", "Сырсөздөр дал келген жок.")}</p>}
    <button className="primary" disabled={busy}>{t("Сохранить пароль", "Сырсөздү сактоо")}</button>
  </form>;
}

export function AccountPanel({ ui, browse, openAdmin }: {ui: Ui; browse: () => void; openAdmin: () => void}) {
  const { t, state, mutate, busy, error } = ui;
  const [code, setCode] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [legacy, setLegacy] = useState("");
  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (await mutate({ action: "passwordLogin", login, password })) setPassword("");
  }

  return <section className="workspace">
    <div className="page-heading"><h1>{state.role === "guest" ? t("Вход в ClubHub", "ClubHub сайтына кирүү") : t("Профиль", "Профиль")}</h1></div>
    {state.passwordSetup ? <PasswordSetup ui={ui}/> : state.role === "guest" ? <>
      <form className="panel narrow credential-panel" onSubmit={signIn}>
        <label>{t("Логин", "Логин")}<input autoComplete="username" name="username" required value={login} maxLength={36} onChange={event => setLogin(event.target.value)}/></label>
        <label>{t("Пароль", "Сырсөз")}<input type="password" name="password" autoComplete="current-password" required value={password} maxLength={128} onChange={event => setPassword(event.target.value)}/></label>
        <button className="primary" disabled={busy}>{t("Войти", "Кирүү")}</button>
      </form>
      <details className="panel narrow credential-panel">
        <summary>{t("Первый вход или сброс пароля", "Биринчи кирүү же сырсөздү кайра коюу")}</summary>
        <form onSubmit={async event => { event.preventDefault(); if (await mutate({ action: "roleLogin", key: code })) setCode(""); }}>
          <label>{t("Одноразовый код от администратора", "Администратор берген бир жолку код")}<input type="password" autoComplete="off" required value={code} maxLength={32} onChange={event => setCode(event.target.value)} /></label>
          <button className="secondary" disabled={busy}>{t("Продолжить", "Улантуу")}</button>
        </form>
      </details>
      <div className="role-actions">
        <button className="secondary" onClick={browse}>{t("Открыть каталог как гость", "Каталогду конок катары ачуу")}</button>
        <button className="secondary" onClick={openAdmin}>{t("Вход администратора", "Администратордун кирүүсү")}</button>
      </div>
    </> : <div className="panel narrow">
      <h2>{state.accountName || roleTitle(state.role, t)}</h2>
      {state.accountName && <p>{roleTitle(state.role, t)}</p>}
      {state.accountLogin && <label>{t("Твой логин", "Логиниң")}<input value={state.accountLogin} readOnly /></label>}
      {state.role === "student" && state.mine.length === 0 && <details className="restore">
        <summary>{t("Перенести прежние заявки", "Мурунку өтүнмөлөрдү өткөрүү")}</summary>
        <form onSubmit={async event => { event.preventDefault(); if (await mutate({ action: "linkLegacy", key: legacy })) setLegacy(""); }}>
          <p>{t("Введи 32-значный личный код из прежнего раздела «Мои заявки».", "Мурунку «Өтүнмөлөрүм» бөлүмүндөгү 32 белгиден турган жеке кодду киргиз.")}</p>
          <label>{t("Прежний личный код", "Мурунку жеке код")}<input required type="password" pattern="[0-9a-fA-F]{32}" maxLength={32} value={legacy} onChange={event => setLegacy(event.target.value)} /></label>
          <button className="secondary" disabled={busy}>{t("Перенести заявки", "Өтүнмөлөрдү өткөрүү")}</button>
        </form>
      </details>}
      <button type="button" className="signout" disabled={busy} onClick={() => mutate({ action: "roleLogout" })}><LogOut size={16}/>{t("Выйти", "Чыгуу")}</button>
    </div>}
    <ErrorLine error={error} t={t}/>
  </section>;
}

export function ManageAccounts({ ui }: {ui: Ui}) {
  const { t, lang, state } = ui;
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [role, setRole] = useState<AccountRole>("student");
  const [name, setName] = useState("");
  const [assignments, setAssignments] = useState<string[]>([]);
  const [issued, setIssued] = useState<{ code: string; login: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const receipt = useRef<HTMLDivElement>(null);
  const students = accounts.filter(account => account.role === "student" && account.active);

  useEffect(() => {
    if (!issued) return;
    receipt.current?.focus({ preventScroll: true });
    receipt.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [issued]);

  useEffect(() => {
    const abort = new AbortController();
    requestData<{ accounts: Account[] }>("/api/accounts", undefined, abort.signal)
      .then(data => setAccounts(data.accounts))
      .catch(error => { if (!abort.signal.aborted) setError(errorCode(error)); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, []);

  async function save(body: unknown) {
    setBusy(true);
    setIssued(null);
    setError("");
    try {
      const { code, login } = await requestData<{ code: string | null; login: string }>("/api/accounts", body);
      if (code) setIssued({ code, login });
      setAccounts((await requestData<{ accounts: Account[] }>("/api/accounts")).accounts);
      return true;
    } catch (error) {
      setError(errorCode(error));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string) {
    setAssignments(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }

  const choices = role === "teacher" ? state.clubs.map(club => ({ id: club.id, name: club.title[lang] })) : students;

  return <div className="role-sections">
    <form className="panel narrow" onSubmit={async event => {
      event.preventDefault();
      if (await save({ action: "create", name, role, clubs: role === "teacher" ? assignments : [], children: role === "parent" ? assignments : [] })) {
        setName("");
        setAssignments([]);
      }
    }}>
      <h2>{t("Выдать код доступа", "Кирүү кодун берүү")}</h2>
      <div className="fields equal">
        <label>{t("Роль", "Роль")}<select value={role} onChange={event => { setRole(event.target.value as AccountRole); setAssignments([]); }}>
          {accountRoles.map(value => <option key={value} value={value}>{roleTitle(value,t)}</option>)}
        </select></label>
        <label>{t("Имя и фамилия", "Аты-жөнү")}<input required maxLength={100} value={name} onChange={event => setName(event.target.value)}/></label>
      </div>
      {role !== "student" && <fieldset className="role-options">
        <legend>{role === "teacher" ? t("Кружки учителя", "Мугалимдин ийримдери") : t("Дети родителя", "Ата-эненин балдары")}</legend>
        {choices.map(choice => <label key={choice.id} className="check"><input type="checkbox" checked={assignments.includes(choice.id)} onChange={() => toggle(choice.id)}/>{choice.name}</label>)}
        {!choices.length && <p>{t("Сначала создай учётную запись ученика.", "Адегенде окуучунун аккаунтун түз.")}</p>}
      </fieldset>}
      <button className="primary" disabled={busy || loading || (role !== "student" && !assignments.length)}>{t("Создать учётную запись", "Аккаунт түзүү")}</button>
    </form>
    {issued && <div className="keybox issued-code" ref={receipt} tabIndex={-1} role="status">
      <strong>{t("Данные для первого входа", "Биринчи кирүү маалыматы")}</strong>
      <p>{t("Передай владельцу логин и одноразовый код. При входе по коду он задаст свой пароль.", "Аккаунт ээсине логин менен бир жолку кодду бер. Ал код менен киргенде өз сырсөзүн түзөт.")}</p>
      <p>{t("Логин", "Логин")} <code>{issued.login}</code></p>
      <p>{t("Одноразовый код", "Бир жолку код")} <code>{issued.code}</code></p>
      <button type="button" className="secondary" onClick={() => navigator.clipboard.writeText(issued.login + "\n" + issued.code).catch(() => setError("network"))}><ClipboardCopy size={16}/>{t("Скопировать логин и код", "Логин менен кодду көчүрүү")}</button>
    </div>}
    <ErrorLine error={error} t={t}/>
    {loading && <p role="status">{t("Загрузка…", "Жүктөлүүдө…")}</p>}
    <div className="records">
      {accounts.map(account => {
        const linked = account.role === "parent"
          ? account.child_ids.map(id => accounts.find(item => item.id === id)?.name).filter(Boolean)
          : account.club_ids.map(id => state.clubs.find(club => club.id === id)?.title[lang]).filter(Boolean);
        return <article className="panel account-row" key={account.id}>
          <div><h3>{account.name}</h3><p>{roleTitle(account.role,t)}{linked.length ? " · " + linked.join(", ") : ""}</p>
          <details><summary>{t("Логин и состояние доступа", "Логин жана кирүү абалы")}</summary><code>{account.id}</code><p>{account.password_set ? t("Пароль задан", "Сырсөз коюлган") : t("Ожидает настройки пароля", "Сырсөз коюла элек")}</p></details></div>
          {account.active ? <div className="button-row">
            <button className="secondary" disabled={busy} onClick={() => { if (window.confirm(t("Сбросить пароль и завершить текущие сеансы?", "Сырсөздү кайра коюп, учурдагы сеанстарды жабалыбы?"))) void save({ action: "rotate", id: account.id }); }}>{t("Сбросить пароль", "Сырсөздү кайра коюу")}</button>
            <button className="secondary" disabled={busy} onClick={() => { if (window.confirm(t("Отключить доступ к этой учётной записи?", "Бул аккаунтка кирүүнү өчүрөлүбү?"))) void save({ action: "disable", id: account.id }); }}>{t("Отключить", "Өчүрүү")}</button>
          </div> : <span>{t("Доступ отключён", "Кирүү өчүрүлгөн")}</span>}
        </article>;
      })}
    </div>
  </div>;
}

export function ParentPanel({ ui }: {ui: Ui}) {
  const { t, lang, state } = ui;
  const [children, setChildren] = useState<ParentChild[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const abort = new AbortController();
    requestData<{ children: ParentChild[] }>("/api/accounts", undefined, abort.signal)
      .then(data => setChildren(data.children))
      .catch(error => { if (!abort.signal.aborted) setError(errorCode(error)); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, []);

  const byId = new Map(state.clubs.map(club => [club.id, club]));
  const matches = studentSearch(query);
  const results = children.filter(child => matches(child.name, ...[...child.clubs, ...child.pending].map(id => byId.get(id)?.title[lang] ?? "")));
  const knownClubs = (ids: string[]): Club[] => ids.flatMap(id => { const club = byId.get(id); return club ? [club] : []; });

  return <section className="workspace">
    <div className="section-head page-heading">
      <h1>{t("Мои дети", "Менин балдарым")}</h1>
      <label className="search"><input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label={t("Поиск по имени ребёнка или кружку", "Баланын аты же ийрим боюнча издөө")} placeholder={t("Имя ребёнка или кружок", "Баланын аты же ийрим")}/></label>
    </div>
    <ErrorLine error={error} t={t}/>
    {loading && <p role="status">{t("Загрузка…", "Жүктөлүүдө…")}</p>}
    {!loading && !error && !results.length && <p>{query ? t("Ничего не найдено", "Эч нерсе табылган жок") : t("Дети пока не привязаны к этому аккаунту.", "Бул аккаунтка балдар байланыштырыла элек.")}</p>}
    <div className="records">{results.map(child => <article className="panel" key={child.id}>
      <h2>{child.name}</h2>
      <h3>{t("Посещает", "Катышат")}</h3>
      {knownClubs(child.clubs).length ? <ul className="role-list">{knownClubs(child.clubs).map(club => <li key={club.id}><strong>{club.title[lang]}</strong> · {dayList(club.days,lang)} · {club.start}–{club.end}</li>)}</ul> : <p>{t("Подтверждённых записей пока нет.", "Ырасталган катталуулар азырынча жок.")}</p>}
      {knownClubs(child.pending).length > 0 && <><h3>{t("На рассмотрении", "Каралууда")}</h3><ul className="role-list">{knownClubs(child.pending).map(club => <li key={club.id}>{club.title[lang]}</li>)}</ul></>}
    </article>)}</div>
  </section>;
}

export function TeacherPanel({ ui }: {ui: Ui}) {
  const { t, lang, state } = ui;
  const [clubs, setClubs] = useState<string[]>([]);
  const [club, setClub] = useState("");
  const [date, setDate] = useState(schoolDate);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const today = schoolDate();
  useEffect(() => {
    const abort = new AbortController();
    requestData<{ clubs: string[] }>("/api/accounts", undefined, abort.signal)
      .then(data => { setClubs(data.clubs); setClub(data.clubs[0] ?? ""); })
      .catch(error => { if (!abort.signal.aborted) setError(errorCode(error)); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, []);

  return <section className="workspace">
    <div className="page-heading"><h1>{t("Посещаемость", "Катышуу")}</h1></div>
    <ErrorLine error={error} t={t}/>
    {loading && <p role="status">{t("Загрузка…", "Жүктөлүүдө…")}</p>}
    {!loading && !error && !clubs.length && <p>{t("Тебе пока не назначены кружки.", "Сага ийримдер дайындала элек.")}</p>}
    {clubs.length > 0 && <div className="panel fields equal">
      <label>{t("Кружок", "Ийрим")}<select value={club} onChange={event => setClub(event.target.value)}>{state.clubs.filter(item => clubs.includes(item.id)).map(item => <option key={item.id} value={item.id}>{item.title[lang]}</option>)}</select></label>
      <label>{t("Дата занятия", "Сабактын күнү")}<input type="date" required max={today} value={date} onChange={event => setDate(event.target.value)}/></label>
    </div>}
    {club && date && date <= today && <Attendance key={club + date} t={t} club={club} date={date}/>}
  </section>;
}

function Attendance({ t, club, date }: {t: T; club: string; date: string}) {
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const path = "/api/attendance";
  useEffect(() => {
    const abort = new AbortController();
    requestData<{ entries: AttendanceEntry[] }>(path + "?" + new URLSearchParams({ club, date }), undefined, abort.signal)
      .then(data => setEntries(data.entries))
      .catch(error => { if (!abort.signal.aborted) setError(errorCode(error)); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [club, date]);

  async function mark(id: string, status: AttendanceStatus) {
    setBusy(true);
    setError("");
    try {
      setEntries((await requestData<{ entries: AttendanceEntry[] }>(path, { club, date, entries: [{ id, status }] })).entries);
    } catch (error) {
      setError(errorCode(error));
    } finally {
      setBusy(false);
    }
  }
  const matches = studentSearch(query);
  const filtered = entries.filter(entry => matches(entry.name, entry.surname, entry.grade));

  return <div className="role-sections">
    <ErrorLine error={error} t={t}/>
    {loading && <p role="status">{t("Загрузка…", "Жүктөлүүдө…")}</p>}
    {!loading && !error && !entries.length && <p>{t("В этом кружке пока нет записанных учеников.", "Бул ийримге окуучулар каттала элек.")}</p>}
    {entries.length > 0 && <label className="search"><input type="search" value={query} onChange={event => setQuery(event.target.value)}
      aria-label={t("Найти ученика в кружке", "Ийримден окуучуну издөө")} placeholder={t("Имя, фамилия или класс", "Аты-жөнү же классы")}/></label>}
    {!loading && entries.length > 0 && !filtered.length && <p>{t("Ничего не найдено", "Эч нерсе табылган жок")}</p>}
    <div className="records">{filtered.map(entry => <article className="panel account-row" key={entry.id}>
      <div><h3>{entry.name} {entry.surname}</h3><p>{t("Класс", "Класс")} · {entry.grade}</p></div>
      <div className="button-row" aria-label={t("Отметить посещаемость", "Катышууну белгилөө")}>
        {attendanceStatuses.map(status => <button key={status} className={entry.status === status ? "primary" : "secondary"} aria-pressed={entry.status === status} disabled={busy} onClick={() => mark(entry.id, status)}>
          {status === "present" ? t("Присутствовал", "Катышты") : t("Отсутствовал", "Катышкан жок")}
        </button>)}
      </div>
    </article>)}</div>
  </div>;
}
