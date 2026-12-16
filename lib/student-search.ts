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
