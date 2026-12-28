/* eslint-disable react/only-export-components */
import { createContext, Fragment, use, useEffect, useMemo, useState } from "react";
import en from "./text/en";
import hi from "./text/hi";

const TEXT = { en, hi };
const KEY = "civiclens-language";
const Words = createContext(null);

function remembered() {
  try { return localStorage.getItem(KEY) === "hi" ? "hi" : "en"; } catch { return "en"; }
}

const find = (lang, key) => key.split(".").reduce((node, part) => node?.[part], TEXT[lang]);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));

function makeWords(lang) {
  const plural = new Intl.PluralRules(lang);
  const day = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric" });
  const t = (key, values = {}) => {
    let text = find(lang, key) ?? find("en", key);
    if (text && typeof text === "object" && !Array.isArray(text)) text = (values.n === 0 && text.zero) || text[plural.select(values.n)] || text.other;
    return typeof text === "string" ? fill(text, values) : text ?? key;
  };
  return {
    lang,
    t,
    // Like t, with buttons or other elements in place of the {curly} words.
    rich: (key, parts) => t(key).split(/(\{\w+\})/).map((piece, i) => <Fragment key={i}>{/^\{\w+\}$/.test(piece) ? parts[piece.slice(1, -1)] : piece}</Fragment>),
    word: (n) => t("words")[n] ?? String(n),
    date: (d) => day.format(d),
    title: (r) => (lang === "hi" && r.titleHi) || r.title || t(`category.${r.category}`),
    place: (r) => r.place || (r.lat !== null ? t("pinned") : t("noPin")),
    line: (r) => (r.fixed && !r.checked ? `${t("neverChecked")}${lang === "hi" ? "।" : "."}` : t(`line.${r.status}`, { department: t(`department.${r.department}`) })),
  };
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(remembered);
  const value = useMemo(() => ({ ...makeWords(lang), setLang }), [lang]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = value.t("title");
    try { localStorage.setItem(KEY, lang); } catch { /* storage is off */ }
  }, [lang, value]);
  return <Words value={value}>{children}</Words>;
}

export const useWords = () => use(Words);
