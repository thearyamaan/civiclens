import { useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { writeComplaint } from "../ai";
import { getComplaint, saveComplaint } from "../data";
import { useWords } from "../i18n";
import en from "../text/en";
import hi from "../text/hi";
import { hasPin, mapLink, officeFor } from "../places";
import { useAction, useApp } from "../state";
import { Back, Dots, Heading, Loading, Notice, Page } from "../components/ui";

// The standard letter, for when the AI is unavailable. It only repeats what the person said.
function standardLetter(words, report, description) {
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
  const stop = words === hi ? "।" : ".";
  const said = description && !/[.!?।]$/.test(description) ? description + stop : description;
  return fill(words.complaint.letter[report.category], {
    where: report.place ? fill(words.complaint.where, { place: report.place }) : "",
    words: said,
  }).replace(/\s+/g, " ").trim();
}

export default function Complaint() {
  const { id } = useParams();
  const { reports } = useApp();
  const { t } = useWords();
  const report = reports?.find((r) => r.id === id);
  if (!report) return <Page back={<Back to="/">{t("nav.map")}</Back>}>{reports ? <Heading className="l">{t("issue.missing")}</Heading> : <Loading />}</Page>;
  return <Letter key={id} report={report} />;
}

function Letter({ report }) {
  const { t, lang } = useWords();
  const { user } = useApp();
  const { state } = useLocation();
  const [letter, setLetter] = useState(null);
  const [letterLang, setLetterLang] = useState(lang);
  const [number, setNumber] = useState("");
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState(null);
  const { busy, error, run } = useAction();
  const begun = useRef(false);

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    (async () => {
      const old = await getComplaint(user, report.id).catch(() => null);
      if (old?.number) setNumber(old.number);
      if (old?.en) return setLetter({ en: old.en, hi: old.hi, by: "saved" });
      const said = state?.words ?? report.description;
      const facts = { photo: state?.thumb || report.thumb, category: en.category[report.category], description: said, place: report.place };
      const ai = state?.noAI ? null : await writeComplaint(facts);
      const fresh = ai || { en: standardLetter(en, report, said), hi: standardLetter(hi, report, said) };
      setLetter({ en: fresh.en, hi: fresh.hi, by: ai ? "ai" : "standard" });
      saveComplaint(user, report.id, { en: fresh.en, hi: fresh.hi, number: old?.number || "" }).catch((err) => console.warn("Letter not saved:", err.message));
    })();
  }, [user, report, state]);

  const office = officeFor(report);
  const officeName = office && (office.name || t(office.nameKey));
  const words = letterLang === "hi" ? hi : en;
  const link = hasPin(report) ? words.complaint.mapLine.replace("{link}", mapLink(report)) : "";
  const full = letter && [letter[letterLang], link].filter(Boolean).join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(full);
      setNote("complaint.copied");
    } catch {
      setNote("complaint.copyFailed");
    }
  }
  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ text: full });
    } catch (err) {
      if (err.name !== "AbortError") copy();
    }
  }
  const saveNumber = (e) => {
    e.preventDefault();
    run(async () => {
      await saveComplaint(user, report.id, { en: letter.en, hi: letter.hi, number });
      setSaved(true);
    });
  };

  const shareButton = <button type="button" className="btn line small" disabled={!letter} onClick={share}>{t("complaint.share")}</button>;
  return (
    <Page wide roomy back={<Back to={`/issue/${report.id}`}>{t("back")}</Back>}>
      <div className="split">
        <div>
          <Heading>{t(!state?.fresh ? "complaint.titleLater" : link ? "complaint.title" : "complaint.titleNoPin")}</Heading>
          <p className="lead">{t(office?.url ? "complaint.leadSite" : office ? "complaint.leadPhone" : "complaint.leadNone")}</p>
        </div>
        <div className="gap-narrow">
          <div className="letter">
            <div className="langs" role="group" aria-label={t("complaint.language")}>
              <button type="button" lang="en" aria-pressed={letterLang === "en"} onClick={() => { setLetterLang("en"); setNote(null); }}>English</button>
              <button type="button" lang="hi" aria-pressed={letterLang === "hi"} onClick={() => { setLetterLang("hi"); setNote(null); }}>हिन्दी</button>
            </div>
            {letter
              ? <p lang={letterLang}>{letter[letterLang]}</p>
              : <p className="wait" role="status"><Dots />{t("complaint.writing")}</p>}
            <p className="foot-note">{letter?.by === "standard" && `${t("complaint.template")} `}{t(link ? "complaint.withMap" : "complaint.withoutMap")}</p>
          </div>
          <div className="buttons" style={{ marginTop: 14 }}>
            <button type="button" className="btn" disabled={!letter} onClick={copy}>{t(note === "complaint.copied" ? "complaint.copied" : "complaint.copy")}</button>
            <p className="hidden-text" role="status">{note === "complaint.copied" && t(note)}</p>
            {note === "complaint.copyFailed" && <Notice role="alert">{t(note)}</Notice>}
            {office?.url
              ? <div className="pair"><a className="btn line small" href={office.url} target="_blank" rel="noreferrer">{t("complaint.open", { office: officeName })}</a><a className="btn line small" href={`tel:${office.phone}`}>{t("complaint.callShort", { phone: office.phone })}</a></div>
              : office && <a className="btn line small" href={`tel:${office.phone}`}>{t("complaint.call", { office: officeName, phone: office.phone })}</a>}
            {shareButton}
          </div>
          <form className="push" onSubmit={saveNumber}>
            <label className="field" htmlFor="complaint-number">{t("complaint.numberLabel")}</label>
            <div className="search-line">
              <input id="complaint-number" className="input" type="text" maxLength={60} autoComplete="off" placeholder={t("complaint.numberHint")} value={number} onChange={(e) => { setNumber(e.target.value); setSaved(false); }} />
              {number.trim() && <button type="submit" className="btn" disabled={busy || !letter}>{t("complaint.numberSave")}</button>}
            </div>
            <p className="row-note" role="status" style={{ marginTop: 8 }}>{saved && t("complaint.numberSaved")}</p>
            {error && <Notice role="alert">{t(error)}</Notice>}
          </form>
        </div>
      </div>
    </Page>
  );
}
