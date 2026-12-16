"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import type { StudentSummary } from "../lib/student-search";
import { ErrorLine, type Ui } from "./ui";
import { errorCode, requestData } from "./role-panels";

type Results = {students: StudentSummary[]; truncated: boolean};

export default function StudentDirectory({ ui }: {ui: Ui}) {
  const {state, lang, t} = ui;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clubTitles = new Map(state.clubs.map(club => [club.id, club.title[lang]]));

  return <div className="admin-content role-sections">
    <form className="panel narrow" onSubmit={async event => {
      event.preventDefault();
      setResults(null);
      setBusy(true);
      setError("");
      try {
        setResults(await requestData<Results>("/api/students", {query}));
      } catch (error) {
        setError(errorCode(error));
      } finally {
        setBusy(false);
      }
    }}>
      <h2>{t("Поиск учеников по записи в кружки", "Ийримдерге катталган окуучуларды издөө")}</h2>
      <label>{t("Имя и фамилия ученика", "Окуучунун аты-жөнү")}
        <input type="search" value={query} required minLength={3} maxLength={120} disabled={busy}
          onChange={event => {setQuery(event.target.value); setResults(null); setError("");}}/>
      </label>
      <button className="primary" disabled={busy || query.trim().length < 3}><Search size={16}/>{t("Найти", "Издөө")}</button>
    </form>
    <ErrorLine error={error} t={t}/>
    {results && <div aria-live="polite" className="records">
      {!results.students.length && <p>{t("Учеников с подтверждёнными записями не найдено.", "Катталуусу ырасталган окуучулар табылган жок.")}</p>}
      {results.students.map(student => <article className="panel" key={student.id}>
        <h3>{student.name} {student.surname}</h3>
        <p>{t("Класс", "Класс")} · {student.grade}</p>
        <ul className="role-list">{student.clubs.map(id => <li key={id}>{clubTitles.get(id)}</li>)}</ul>
      </article>)}
      {results.truncated && <p>{t("Уточни имя или фамилию, чтобы сузить поиск.", "Издөөнү тактоо үчүн окуучунун атын же фамилиясын толук жаз.")}</p>}
    </div>}
  </div>;
}
