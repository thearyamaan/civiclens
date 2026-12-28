import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DEPARTMENTS, summarise } from "../ai";
import { sendRepair, setPin, setStatus } from "../data";
import { useWords } from "../i18n";
import { hasPin } from "../places";
import { byWait } from "../report";
import { useAction, useApp } from "../state";
import PhotoStep from "../components/PhotoStep";
import PinPicker from "../components/PinPicker";
import { Back, Dots, Heading, Loading, Notice, Page, Photo, Status, Title } from "../components/ui";

export function Desk() {
  const { t, word, place, lang } = useWords();
  const { reports } = useApp();
  const [department, setDepartment] = useState("");
  const [summary, setSummary] = useState(null);
  const { busy, run } = useAction();
  const all = reports || [];
  const list = all.filter((r) => !department || r.department === department).sort(byWait);
  const toDo = list.filter((r) => !r.fixed).length;
  const missing = all.filter((r) => !hasPin(r)).length;

  return (
    <Page wide back={<Back to="/">{t("nav.map")}</Back>}>
      <Heading className="xl" style={{ marginTop: 8 }}>{!reports ? t("desk.title") : toDo ? t("desk.toDo", { n: toDo, word: word(toDo) }) : t("desk.allDone")}</Heading>
      {!reports && <div className="gap"><Loading /></div>}
      <div className="split" style={{ marginTop: 24 }}>
        <label className="field">{t("desk.filter")}
          <select className="input" value={department} onChange={(e) => { setDepartment(e.target.value); setSummary(null); }}>
            <option value="">{t("desk.allDepartments")}</option>
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{t(`department.${d}`)}</option>)}
          </select>
        </label>
        <div className="pair low">
          {missing > 0 && <Link className="btn small" to="/desk/pins">{t("desk.pins", { n: missing })}</Link>}
          <button type="button" className="btn line small" disabled={busy || !list.length} onClick={() => run(async () => setSummary(await summarise(list, lang)))}>{t(busy ? "desk.summarising" : "desk.summary")}{busy && <Dots />}</button>
        </div>
      </div>
      {summary && !busy && (
        <div className="letter gap" role="status">
          {summary.category && <p>{t("desk.mostCategory", { category: t(`category.${summary.category.name}`), n: summary.category.n, total: list.length })}</p>}
          {summary.place && <p>{t("desk.mostPlace", { place: summary.place.name, n: summary.place.n })}</p>}
          <p style={{ marginTop: 10 }}>{summary.pattern ? `${summary.pattern} ${summary.next}` : t("desk.summaryNone")}</p>
        </div>
      )}
      <ul className="gap" style={{ borderTop: "3px solid var(--ink)" }}>
        {list.map((r) => <DeskRow key={r.id} report={r} place={place(r)} />)}
      </ul>
    </Page>
  );
}

function DeskRow({ report, place }) {
  const { t } = useWords();
  const { user } = useApp();
  const { busy, error, run } = useAction();
  const next = report.status === "Open" ? "In Progress" : "Open";
  return (
    <li className="desk-row">
      <Link className="short-row" to={`/issue/${report.id}`}>
        <Photo report={report} decorative />
        <span><strong><Title report={report} /></strong><span className="quiet">{[place, !report.fixed && t("days", { n: report.days })].filter(Boolean).join(", ")}</span></span>
      </Link>
      <Status report={report} />
      {!report.fixed && report.status !== "Waiting for check" && (
        <div className="desk-acts">
          <button type="button" className="pill grey" disabled={busy} onClick={() => run(() => setStatus(user, report.id, next))}>{t(report.status === "Open" ? "desk.pick" : "desk.release")}</button>
          <Link className="pill yellow" to={`/issue/${report.id}/repair`}>{t("desk.repair")}</Link>
        </div>
      )}
      {report.status === "Waiting for check" && <span className="quiet">{t("desk.waiting")}</span>}
      {error && <Notice role="alert">{t(error)}</Notice>}
    </li>
  );
}

export function Repair() {
  const { id } = useParams();
  const { t } = useWords();
  const { user, reports } = useApp();
  const go = useNavigate();
  const { busy, error, run } = useAction();
  const report = reports?.find((r) => r.id === id);
  const back = <Back to="/desk">{t("nav.desk")}</Back>;
  if (!report) return <Page back={back}>{reports ? <Heading className="l">{t("issue.missing")}</Heading> : <Loading />}</Page>;
  return (
    <Page wide back={back}>
      <PhotoStep
        title={t("desk.repairTitle")}
        lead={t("desk.repairLead")}
        hideLead={t("desk.repairHide")}
        doneLabel={t(busy ? "report.sending" : "desk.repairSend")}
        busy={busy}
        error={error}
        onDone={(photo) => run(async () => { await sendRepair(user, id, photo); go(`/issue/${id}`, { replace: true }); })}
      />
    </Page>
  );
}

export function MissingPins() {
  const { t, title, place } = useWords();
  const { user, reports } = useApp();
  const { busy, error, run } = useAction();
  const [chosenId, setChosenId] = useState(null);
  const [pin, setPinHere] = useState(null);
  const [saved, setSaved] = useState(false);
  const missing = (reports || []).filter((r) => !hasPin(r)).sort(byWait);
  const chosen = missing.find((r) => r.id === chosenId) || missing[0];
  const choose = (id) => { setChosenId(id); setPinHere(null); setSaved(false); };

  return (
    <Page wide back={<Back to="/desk">{t("nav.desk")}</Back>}>
      <Heading className="l" style={{ marginTop: 8 }}>{t("pins.title")}</Heading>
      <p className="lead">{t(reports && !missing.length ? "pins.none" : "pins.lead")}</p>
      {saved && <div className="gap"><Notice>{t("pins.saved")}</Notice></div>}
      {!reports && <Loading />}
      {chosen && (
        <div className="stack gap">
          <section aria-label={t("pins.choose")}>
            <ul className="pin-list">
              {missing.map((r) => (
                <li key={r.id}><button type="button" aria-pressed={r.id === chosen.id} onClick={() => choose(r.id)}><Photo report={r} decorative /><span><strong>{title(r)}</strong><span className="quiet">{place(r)}</span></span></button></li>
              ))}
            </ul>
          </section>
          <PinPicker key={chosen.id} label={t("pins.title")} query={chosen.place} pin={pin} onPin={(at) => { setPinHere(at); setSaved(false); }} />
          {error && <Notice role="alert">{t(error)}</Notice>}
          <button type="button" className="btn" disabled={!pin || busy} onClick={() => run(async () => { await setPin(user, chosen.id, pin); choose(null); setSaved(true); })}>{t("pins.save")}</button>
        </div>
      )}
    </Page>
  );
}
