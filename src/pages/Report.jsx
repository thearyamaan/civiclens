import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CATEGORIES, DEPARTMENTS, SEVERITIES, sortByKeywords, sortWithAI } from "../ai";
import { createReport, joinReport } from "../data";
import { useWords } from "../i18n";
import { hasPin, metresBetween } from "../places";
import { byWait } from "../report";
import { useAction, useApp } from "../state";
import { MapBox, Marker, PhotoPin, showAll } from "../components/Map";
import PhotoStep from "../components/PhotoStep";
import PinPicker from "../components/PinPicker";
import { Back, Choose, Dots, Heading, Notice, Page, Photo } from "../components/ui";

const LISTS = { category: CATEGORIES, severity: SEVERITIES, department: DEPARTMENTS };
const NEAR = 100; // metres

function Where({ draft, change, onNext }) {
  const { t } = useWords();
  const [suggestion, setSuggestion] = useState(draft.pin ? null : draft.photoPosition);
  const [problem, setProblem] = useState(null);
  function next(e) {
    e.preventDefault();
    if (!draft.pin && !draft.place.trim()) return setProblem("report.placeNeeded");
    if (!draft.photo && !draft.description.trim()) return setProblem("report.wordsNeeded");
    onNext();
  }
  return (
    <div className="stack">
      <Heading className="l">{t("report.whereTitle")}</Heading>
      <p className="lead" style={{ marginTop: 0 }}>{t("report.whereLead")}</p>
      <PinPicker
        label={t("report.whereTitle")}
        pin={draft.pin}
        suggestion={suggestion}
        onSuggestion={(s) => { setSuggestion(s); if (!s) change({ photoPosition: null }); }}
        onPin={(pin) => change({ pin })}
        onPlace={(place) => change({ place })}
      />
      <form className="stack" onSubmit={next}>
        <div className="split">
          <label className="field">{t("report.placeLabel")}
            <input className="input" type="text" maxLength={160} placeholder={t("report.placeHint")} value={draft.place} onChange={(e) => change({ place: e.target.value })} />
          </label>
          <label className="field gap-narrow">{t(draft.photo ? "report.wordsLabel" : "report.wordsLabelNeeded")}
            <textarea className="input" rows={2} maxLength={1000} placeholder={t("report.wordsHint")} value={draft.description} onChange={(e) => change({ description: e.target.value })} />
          </label>
        </div>
        {problem && <Notice role="alert">{t(problem)}</Notice>}
        <p className="row-note">{t("report.privacy")}</p>
        <div><button type="submit" className="btn">{t("report.next")}</button></div>
      </form>
    </div>
  );
}

function CheckAI({ draft, change, answer, final, onEdit, onMovePin, onSend, busy, error }) {
  const { t, rich, place } = useWords();
  const [choosing, setChoosing] = useState(null);
  const inside = { category: "categoryIn", severity: "severity", department: "department" };
  const list = { category: "category", severity: "severity", department: "department" };
  const yellow = (field) => (
    <button type="button" onClick={() => setChoosing(field)} aria-haspopup="dialog">{t(`${inside[field]}.${final[field]}`)}</button>
  );
  const noWords = !answer.ai && !draft.description.trim();
  const note = answer.ai ? "report.byAI" : noWords ? "report.needWords" : answer.failed ? "report.byKeywords" : "report.byWords";
  return (
    <div className="split">
      {draft.photo ? <Photo report={{ ...final, thumb: draft.photo.full, title: "" }} className="shot" /> : <span className="shot no-photo" />}
      <div className="stack" style={{ flex: 1 }}>
        <p className="say inset" role="status">{rich("report.sentence", { category: yellow("category"), severity: yellow("severity"), department: yellow("department") })}</p>
        <p className="quiet inset" style={{ fontSize: 17 }}>{t(note)}</p>
        {!answer.ai && (
          <label className="field">{t("report.wordsLabelNeeded")}
            <textarea className="input" rows={2} maxLength={1000} placeholder={t("report.wordsHint")} value={draft.description} onChange={(e) => change({ description: e.target.value })} />
          </label>
        )}
        <div className="place-bar">
          <span>{draft.place.trim() || place({ place: "", ...(draft.pin || { lat: null }) })}</span>
          <button type="button" className="pill" onClick={onMovePin}>{t("report.movePin")}</button>
        </div>
        {error && <Notice role="alert">{t(error)}</Notice>}
        <div className="push"><button type="button" className="btn" disabled={busy || noWords} onClick={onSend}>{t(busy ? "report.sending" : "report.send")}</button></div>
      </div>
      {choosing && (
        <Choose
          title={t(`report.choose.${choosing}`)}
          value={final[choosing]}
          options={LISTS[choosing].map((value) => ({ value, label: t(`${list[choosing]}.${value}`) }))}
          onPick={(value) => onEdit(choosing, value)}
          onClose={() => setChoosing(null)}
        />
      )}
    </div>
  );
}

function SameOne({ reports, pin, hasPhoto, onYes, onNo, busy, error }) {
  const { t, title, place, line } = useWords();
  const [at, setAt] = useState(0);
  const other = reports[at];
  const [failed, setFailed] = useState(false);
  const above = pin.lat >= other.lat; // keeps the two pins from covering each other
  return (
    <div className="page yellow-page same-page">
      <div className="same-map">
        {failed ? <Photo report={other} className="shot" /> : (
          <MapBox key={other.id} label={t("same.mapLabel")} center={other} zoom={17} onFail={() => setFailed(true)} onReady={(m) => showAll(m, [other, pin], { top: 130, bottom: 130, left: 90, right: 90 }, 16.5)}>
            <PhotoPin report={other} chosen anchor={above ? "top" : "bottom"} />
            <Marker at={pin} anchor={above ? "bottom" : "top"}><div className={`you ${above ? "" : "below"}`}><span>{t("same.you")}</span></div></Marker>
          </MapBox>
        )}
      </div>
      <main className="same-words">
        <Heading>{t("same.title")}</Heading>
        <p style={{ marginTop: 18, fontSize: 19, fontWeight: 500 }}>{title(other)}, {place(other)}. {line(other)}</p>
        {reports.length > 1 && <button type="button" className="text-btn" style={{ alignSelf: "flex-start" }} onClick={() => setAt((at + 1) % reports.length)}>{t("same.another", { n: reports.length - 1 })}</button>}
        {error && <div className="gap"><Notice role="alert">{t(error)}</Notice></div>}
        <div className="push buttons">
          <button type="button" className="btn" disabled={busy} onClick={() => onYes(other)}>{t(hasPhoto ? "same.yes" : "same.yesNoPhoto")}</button>
          <button type="button" className="btn line" disabled={busy} onClick={onNo}>{t("same.no")}</button>
        </div>
      </main>
    </div>
  );
}

export default function Report() {
  const { t } = useWords();
  const { user, reports } = useApp();
  const go = useNavigate();
  const { busy, error, run } = useAction();
  const [step, setStep] = useState("photo"); // photo, where, thinking, check, same
  const [draft, setDraft] = useState({ photo: null, photoPosition: null, pin: null, place: "", description: "" });
  const [answer, setAnswer] = useState({ ai: null, failed: false, for: null });
  const [edits, setEdits] = useState({});
  const turn = useRef(0);
  const change = (more) => setDraft((d) => ({ ...d, ...more }));

  // The AI's answer if there is one, otherwise keywords. The person's own choices always win.
  const suggested = useMemo(() => answer.ai || sortByKeywords(draft.description), [answer.ai, draft.description]);
  const final = { category: suggested.category, severity: suggested.severity, department: suggested.department, ...edits };

  async function sort() {
    const key = `${draft.photo?.full.length}|${draft.description.trim()}`;
    if (answer.for === key && (answer.ai || !draft.photo)) return setStep("check"); // only the pin moved
    setEdits({});
    if (!draft.photo) {
      setAnswer({ ai: null, failed: false, for: key });
      return setStep("check");
    }
    const mine = ++turn.current;
    setStep("thinking");
    const ai = await sortWithAI(draft.photo.full, draft.description);
    if (mine !== turn.current) return; // they went back, or chose to sort it themselves
    setAnswer({ ai, failed: !ai, for: key });
    setStep("check");
  }

  // Unfixed reports of the same kind, close to this pin.
  const near = useMemo(() => (hasPin(draft.pin)
    ? (reports || []).filter((r) => !r.fixed && r.category === final.category && hasPin(r) && metresBetween(r, draft.pin) <= NEAR).sort(byWait)
    : []), [reports, draft.pin, final.category]);

  const create = () => run(async () => {
    const { ai } = answer;
    const changed = ["category", "severity", "department"].some((f) => final[f] !== suggested[f]);
    const words = draft.description.trim();
    // The AI's title only fits if its category was right.
    const useTitle = ai && ai.category === final.category;
    const id = await createReport(user, {
      ...final,
      title: (useTitle && ai.title) || (words.length > 60 ? `${words.slice(0, 57).trim()}...` : words),
      titleHi: (useTitle && ai.titleHi) || "",
      description: words,
      place: draft.place.trim(),
      pin: draft.pin,
      photo: draft.photo,
      ai: ai ? { category: ai.category, severity: ai.severity, department: ai.department, model: ai.model } : null,
      classifiedBy: changed ? "manual" : ai ? "ai" : "keywords",
    });
    go(`/issue/${id}/complaint`, { replace: true, state: { fresh: true, noAI: answer.failed } });
  });

  const join = (other) => run(async () => {
    await joinReport(user, other.id, draft.photo);
    // Their letter uses their own words and photo, not the first person's.
    go(`/issue/${other.id}/complaint`, { replace: true, state: { fresh: true, noAI: answer.failed, words: draft.description.trim(), thumb: draft.photo?.thumb } });
  });

  if (step === "same" && near.length) return <SameOne reports={near} pin={draft.pin} hasPhoto={Boolean(draft.photo)} onYes={join} onNo={create} busy={busy} error={error} />;

  const back = {
    photo: <Back to="/">{t("nav.map")}</Back>,
    where: <Back onClick={() => setStep("photo")}>{t("back")}</Back>,
    thinking: <Back onClick={() => { turn.current++; setStep("where"); }}>{t("back")}</Back>,
    check: <Back onClick={() => setStep("where")}>{t("back")}</Back>,
    same: <Back onClick={() => setStep("check")}>{t("back")}</Back>,
  }[step];

  return (
    <Page wide back={back}>
      {step === "photo" && (
        <PhotoStep
          title={t("report.photoTitle")}
          lead={t("report.photoLead")}
          doneLabel={t("report.next")}
          onDone={(photo, position) => { change({ photo, photoPosition: position }); setStep("where"); }}
          extra={<button type="button" className="text-btn" style={{ alignSelf: "flex-start" }} onClick={() => { change({ photo: null, photoPosition: null }); setStep("where"); }}>{t("report.noPhoto")}</button>}
        />
      )}
      {step === "where" && <Where draft={draft} change={change} onNext={sort} />}
      {step === "thinking" && (
        <div className="split">
          <Photo report={{ thumb: draft.photo.full, title: "", category: "Other" }} className="shot" decorative />
          <div className="stack" role="status">
            <Heading className="l">{t("report.thinking")} <Dots /></Heading>
            <p className="lead" style={{ marginTop: 0 }}>{t("report.thinkingLead")}</p>
            <button type="button" className="text-btn" style={{ alignSelf: "flex-start" }} onClick={() => { turn.current++; setAnswer({ ai: null, failed: false, for: null }); setStep("check"); }}>{t("report.sortMyself")}</button>
          </div>
        </div>
      )}
      {step === "check" && (
        <CheckAI
          draft={draft} change={change} answer={answer} final={final} busy={busy} error={error}
          onEdit={(field, value) => setEdits((e) => ({ ...e, [field]: value }))}
          onMovePin={() => setStep("where")}
          onSend={() => (near.length ? setStep("same") : create())}
        />
      )}
    </Page>
  );
}
