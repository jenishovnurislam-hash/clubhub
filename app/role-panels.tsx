"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ClipboardCopy, LogOut } from "lucide-react";
import { attendanceStatuses, schoolDate, type Account, type AttendanceEntry, type AttendanceStatus, type Role } from "../lib/roles";
import { ErrorLine, type T, type Ui } from "./ui";

export function roleTitle(role: Role, t: T) {
  const labels: Record<Role, string> = {
    guest: t("Гость", "Конок"),
    teacher: t("Учитель", "Мугалим"),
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

export function AccountPanel({ ui, browse, openAdmin }: {ui: Ui; browse: () => void; openAdmin: () => void}) {
  const { t, state, mutate, busy, error } = ui;
  const [code, setCode] = useState("");
  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (await mutate({ action: "roleLogin", key: code })) setCode("");
  }

  return <section className="workspace">
    <div className="page-heading"><h1>{state.role === "guest" ? t("Вход для учителя", "Мугалим үчүн кирүү") : t("Профиль", "Профиль")}</h1></div>
    {state.role === "guest" ? <>
      <form className="panel narrow" onSubmit={signIn}>
        <p>{t("Введи код учителя, который выдал администратор.", "Администратор берген мугалимдин кодун киргиз.")}</p>
        <label>{t("Код доступа", "Кирүү коду")}<input type="password" autoComplete="current-password" required value={code} maxLength={128} onChange={event => setCode(event.target.value)} /></label>
        <button className="primary" disabled={busy}>{t("Войти", "Кирүү")}</button>
      </form>
      <div className="role-actions">
        <button className="secondary" onClick={browse}>{t("Открыть каталог как гость", "Каталогду конок катары ачуу")}</button>
        <button className="secondary" onClick={openAdmin}>{t("Вход администратора", "Администратордун кирүүсү")}</button>
      </div>
    </> : <div className="panel narrow">
      <h2>{state.accountName || roleTitle(state.role, t)}</h2>
      {state.accountName && <p>{roleTitle(state.role, t)}</p>}
      <button type="button" className="signout" disabled={busy} onClick={() => mutate({ action: "roleLogout" })}><LogOut size={16}/>{t("Выйти", "Чыгуу")}</button>
    </div>}
    <ErrorLine error={error} t={t}/>
  </section>;
}

export function ManageAccounts({ ui }: {ui: Ui}) {
  const { t, lang, state } = ui;
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [name, setName] = useState("");
  const [assignments, setAssignments] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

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
    setCode("");
    setError("");
    try {
      const { code } = await requestData<{ code: string | null }>("/api/accounts", body);
      setCode(code ?? "");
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

  const choices = state.clubs.map(club => ({ id: club.id, name: club.title[lang] }));

  return <div className="role-sections">
    <form className="panel narrow" onSubmit={async event => {
      event.preventDefault();
      if (await save({ action: "create", name, role: "teacher", clubs: assignments })) {
        setName("");
        setAssignments([]);
      }
    }}>
      <h2>{t("Добавить учителя", "Мугалим кошуу")}</h2>
      <div className="fields equal">
        <label>{t("Имя и фамилия", "Аты-жөнү")}<input required maxLength={100} value={name} onChange={event => setName(event.target.value)}/></label>
      </div>
      <fieldset className="role-options">
        <legend>{t("Кружки учителя", "Мугалимдин ийримдери")}</legend>
        {choices.map(choice => <label key={choice.id} className="check"><input type="checkbox" checked={assignments.includes(choice.id)} onChange={() => toggle(choice.id)}/>{choice.name}</label>)}
      </fieldset>
      <button className="primary" disabled={busy || loading || !assignments.length}>{t("Создать учётную запись", "Аккаунт түзүү")}</button>
    </form>
    {code && <div className="keybox" role="status">
      <strong>{t("Личный код доступа", "Жеке кирүү коду")}</strong>
      <p>{t("Передай этот код владельцу учётной записи. Здесь он показывается один раз.", "Кодду аккаунттун ээсине бер. Бул жерде код бир жолу көрсөтүлөт.")}</p>
      <div className="keyline"><code>{code}</code><button type="button" className="icon-button" aria-label={t("Скопировать код", "Кодду көчүрүү")} onClick={() => navigator.clipboard.writeText(code).catch(() => setError("network"))}><ClipboardCopy size={16}/></button></div>
    </div>}
    <ErrorLine error={error} t={t}/>
    {loading && <p role="status">{t("Загрузка…", "Жүктөлүүдө…")}</p>}
    <div className="records">
      {accounts.map(account => {
        const linked = account.club_ids.map(id => state.clubs.find(club => club.id === id)?.title[lang]).filter(Boolean);
        return <article className="panel account-row" key={account.id}>
          <div><h3>{account.name}</h3><p>{roleTitle(account.role,t)}{linked.length ? " · " + linked.join(", ") : ""}</p></div>
          {account.active ? <div className="button-row">
            <button className="secondary" disabled={busy} onClick={() => { if (window.confirm(t("Заменить код и завершить текущие сеансы?", "Кодду алмаштырып, учурдагы сеанстарды жабалыбы?"))) void save({ action: "rotate", id: account.id }); }}>{t("Заменить код", "Кодду алмаштыруу")}</button>
            <button className="secondary" disabled={busy} onClick={() => { if (window.confirm(t("Отключить доступ к этой учётной записи?", "Бул аккаунтка кирүүнү өчүрөлүбү?"))) void save({ action: "disable", id: account.id }); }}>{t("Отключить", "Өчүрүү")}</button>
          </div> : <span>{t("Доступ отключён", "Кирүү өчүрүлгөн")}</span>}
        </article>;
      })}
    </div>
  </div>;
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
  return <div className="role-sections">
    <ErrorLine error={error} t={t}/>
    {loading && <p role="status">{t("Загрузка…", "Жүктөлүүдө…")}</p>}
    {!loading && !error && !entries.length && <p>{t("В этом кружке пока нет записанных учеников.", "Бул ийримге окуучулар каттала элек.")}</p>}
    <div className="records">{entries.map(entry => <article className="panel account-row" key={entry.id}>
      <div><h3>{entry.name} {entry.surname}</h3><p>{t("Класс", "Класс")} · {entry.grade}</p></div>
      <div className="button-row" aria-label={t("Отметить посещаемость", "Катышууну белгилөө")}>
        {attendanceStatuses.map(status => <button key={status} className={entry.status === status ? "primary" : "secondary"} aria-pressed={entry.status === status} disabled={busy} onClick={() => mark(entry.id, status)}>
          {status === "present" ? t("Присутствовал", "Катышты") : t("Отсутствовал", "Катышкан жок")}
        </button>)}
      </div>
    </article>)}</div>
  </div>;
}
