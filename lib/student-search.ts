export type StudentSummary = {
  id: string;
  name: string;
  surname: string;
  grade: string;
  clubs: string[];
};

function normalize(text: string) {
  return text.normalize("NFC").trim().toLowerCase().replace(/ё/g, "е");
}

export function studentSearch(query: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return (...fields: string[]) => {
    const text = normalize(fields.join(" "));
    return terms.every(term => text.includes(term));
  };
}

export function fullNameSearch(query: string) {
  const canonical = (text: string) => normalize(text).replace(/\s+/g, " ");
  const target = canonical(query);
  return (name: string, surname: string) =>
    Boolean(name.trim() && surname.trim()) &&
    (canonical(name + " " + surname) === target || canonical(surname + " " + name) === target);
}

export function gradeSearch(query = "") {
  const canonical = (value: string) => normalize(value)
    .replace(/[\s-]+/g, "")
    .replace(/a/g, "а")
    .replace(/b/g, "б");
  const wanted = canonical(query);
  return (grade: string) => !query.trim() || (wanted !== "" && canonical(grade) === wanted);
}
