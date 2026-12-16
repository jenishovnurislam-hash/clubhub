"use client";

import { useEffect, useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import type { Contact } from "../lib/roles";
import { errorCode, requestData } from "./role-panels";
import { ErrorLine, type Ui } from "./ui";

export default function Contacts({ ui }: {ui: Ui}) {
  const { t, lang, state } = ui;
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selected, setSelected] = useState("admin");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    requestData<Contact[]>("/api/contacts", undefined, abort.signal).then(setContacts)
      .catch(error => { if (!abort.signal.aborted) setError(errorCode(error)); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, []);

  const current = contacts.find(contact => contact.id === selected);
  const admin = contacts.find(contact => contact.id === "admin");
  const teachers = state.clubs.flatMap(club => {
    const contact = contacts.find(item => item.id === club.id);
    return contact ? [{ contact, name: club.teacher, title: club.title[lang] }] : [];
  });

  function links(contact: Contact) {
    return <div className="role-actions">
      {contact.phone && <a className="secondary" href={"tel:" + contact.phone}><Phone size={16}/>{contact.phone}</a>}
      {contact.whatsapp && <a className="secondary" href={"https://wa.me/" + contact.whatsapp.slice(1)} target="_blank" rel="noreferrer"><MessageCircle size={16}/>WhatsApp · {contact.whatsapp}</a>}
    </div>;
  }

  return <section className="workspace">
    <div className="page-heading"><h1>{t("Контакты","Байланыш")}</h1></div>
    <ErrorLine error={error} t={t}/>
    {loading && <p role="status">{t("Загрузка…", "Жүктөлүүдө…")}</p>}
    {!loading && !error && !admin && !teachers.length && <p>{t("Контактные номера пока не указаны.", "Байланыш номерлери азырынча көрсөтүлгөн жок.")}</p>}
    <div className="queue">
      {admin && <article className="panel"><h2>{t("Администратор","Администратор")}</h2>{links(admin)}</article>}
      {teachers.map(({ contact, name, title }) => <article className="panel" key={contact.id}><h2>{name}</h2><p>{title}</p>{links(contact)}</article>)}
    </div>
    {state.admin && <form className="panel narrow contact-form" key={selected + (current?.phone ?? "") + (current?.whatsapp ?? "")} onSubmit={async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      setBusy(true);
      setError("");
      setSaved(false);
      try {
        setContacts(await requestData<Contact[]>("/api/contacts", { id: selected, phone: data.get("phone"), whatsapp: data.get("whatsapp") }));
        setSaved(true);
      } catch (error) {
        setError(errorCode(error));
      } finally {
        setBusy(false);
      }
    }}>
      <h2>{t("Редактировать контакты","Байланышты түзөтүү")}</h2>
      <label>{t("Чьи контакты","Кимдин байланышы")}<select value={selected} disabled={busy || loading} onChange={event => { setSelected(event.target.value); setSaved(false); }}>
        <option value="admin">{t("Администратор","Администратор")}</option>
        {state.clubs.map(club => <option value={club.id} key={club.id}>{club.teacher} · {club.title[lang]}</option>)}
      </select></label>
      <div className="fields equal">
        <label>{t("Номер телефона","Телефон номери")}<input name="phone" type="tel" maxLength={30} placeholder="+996" defaultValue={current?.phone}/></label>
        <label>{t("Номер WhatsApp","WhatsApp номери")}<input name="whatsapp" type="tel" maxLength={30} placeholder="+996" defaultValue={current?.whatsapp}/></label>
      </div>
      <p>{t("Укажи международный номер с кодом страны. Пустое поле скроет номер.", "Өлкөнүн коду менен эл аралык номерди киргиз. Бош талаада номер көрсөтүлбөйт.")}</p>
      <button className="primary" disabled={busy || loading}>{t("Сохранить контакты","Байланышты сактоо")}</button>
      {saved && <p role="status">{t("Контакты сохранены.","Байланыш сакталды.")}</p>}
    </form>}
  </section>;
}
