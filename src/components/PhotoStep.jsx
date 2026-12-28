import { useRef, useState } from "react";
import { useWords } from "../i18n";
import { openPhoto, PhotoError, savePhoto } from "../photo";
import HideFaces from "./HideFaces";
import { Camera, Dots, Heading, Notice } from "./ui";

// Choose a photo, then hide faces and number plates. Used for reports and for repairs.
export default function PhotoStep({ title, lead, doneLabel, hideLead, onDone, busy, error, extra, note }) {
  const { t } = useWords();
  const input = useRef(null);
  const canvas = useRef(null);
  const [photo, setPhoto] = useState(null);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState(null);

  async function choose(e) {
    const file = e.target.files[0];
    e.target.value = ""; // so the same photo can be chosen again
    if (!file) return;
    setOpening(true);
    setProblem(null);
    try {
      setPhoto({ ...(await openPhoto(file)), key: Date.now() });
    } catch (err) {
      setProblem(err instanceof PhotoError ? err.message : "photo.cantOpen");
    }
    setOpening(false);
  }

  const messages = <>{problem && <Notice role="alert">{t(problem)}</Notice>}{error && <Notice role="alert">{t(error)}</Notice>}</>;
  const picker = <input ref={input} type="file" accept="image/*" className="hidden-text" tabIndex={-1} aria-hidden="true" onChange={choose} />;

  if (!photo) {
    return (
      <div className="split">
        {picker}
        <button type="button" className="pick-photo" onClick={() => input.current.click()} disabled={opening}>
          {opening ? <><Dots /><span role="status">{t("report.opening")}</span></> : <><Camera size={54} color="#1C1710" />{t("report.takePhoto")}</>}
        </button>
        <div className="stack">
          <Heading className="l gap">{title}</Heading>
          <p className="lead" style={{ marginTop: 0 }}>{lead}</p>
          {messages}
          {extra}
        </div>
      </div>
    );
  }
  return (
    <div className="split">
      {picker}
      <div><HideFaces key={photo.key} original={photo.canvas} canvasRef={canvas} onChange={() => input.current.click()} /></div>
      <div className="stack" style={{ flex: 1 }}>
        <Heading key="hide" className="l inset">{t("report.hideTitle")}</Heading>
        <p className="lead inset" style={{ marginTop: 0 }}>{hideLead || t("report.hideLead")}</p>
        {messages}
        {note}
        <div className="push"><button type="button" className="btn" disabled={busy || opening} onClick={() => onDone(savePhoto(canvas.current), photo.position)}>{doneLabel}</button></div>
      </div>
    </div>
  );
}
