"use client";

import { useState, type FormEvent } from "react";
import { Search, UsersRound } from "lucide-react";
import type { StudentSummary } from "../lib/roles";
import { requestData, errorCode } from "./role-panels";
import { ErrorLine, type Ui } from "./ui";

export default function StudentSearch({ ui }: { ui: Ui }) {
  const { t, lang, state } = ui;
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<StudentSummary[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function search(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMatches(null);
    if (!/\S\s+\S/.test(query.trim())) {
      setError("fullName");
      return;
    }
    setBusy(true);
    try {
      const data = await requestData<{students: StudentSummary[]}>("/api/students", { query });
      setMatches(data.students);
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  }

  return <section className="workspace">
    <div className="page-heading">
      <span className="eyebrow"><UsersRound/>{t("Ученики", "Окуучулар")}</span>
      <h1>{t("Поиск ученика", "Окуучуну издөө")}</h1>
      <p>{t("Введи имя и фамилию полностью в любом порядке. Здесь видны только подтверждённые кружки.",
        "Атын жана фамилиясын каалаган тартипте толук жаз. Бул жерде ырасталган ийримдер гана көрсөтүлөт.")}</p>
    </div>
    <form className="student-search" role="search" onSubmit={search}>
      <label className="search">
        <Search size={19}/>
        <input type="search" autoComplete="off" maxLength={121} required disabled={busy}
          aria-label={t("Имя и фамилия", "Аты-жөнү")} placeholder={t("Имя и фамилия", "Аты-жөнү")}
          value={query} onChange={event => {setQuery(event.target.value); setError(""); setMatches(null);}}/>
      </label>
      <button className="primary" disabled={busy}>{busy ? t("Ищем…", "Издөөдө…") : t("Найти", "Издөө")}</button>
    </form>
    {error === "fullName" ? <p role="alert">{t("Укажи и имя, и фамилию.", "Атын да, фамилиясын да жаз.")}</p> : <ErrorLine t={t} error={error}/>}
    <div className="role-sections" aria-live="polite">
      {matches?.length === 0 && <div className="empty"><Search/>
        <h2>{t("Записей не найдено", "Жазуулар табылган жок")}</h2>
        <p>{t("Проверь написание. Возможно, у ученика ещё нет подтверждённых кружков.",
          "Жазылышын текшер. Окуучунун азырынча ырасталган ийримдери жок болушу мүмкүн.")}</p>
      </div>}
      {matches && matches.length > 1 && <p>{t("Найдено несколько учеников с таким именем.", "Мындай аты-жөнү бар бир нече окуучу табылды.")}</p>}
      {matches?.map((student, index) => <article key={index} className="panel student-result">
        <h2>{student.name} {student.surname}</h2>
        <ul>{state.clubs.filter(club => student.clubs.includes(club.id)).map(club =>
          <li key={club.id}><img src={"/media/"+club.id+".webp"} alt="" width="58" height="44"/>{club.title[lang]}</li>
        )}</ul>
      </article>)}
    </div>
  </section>;
}
