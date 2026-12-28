import { useEffect, useRef, useState } from "react";
import { useWords } from "../i18n";
import { blurArea } from "../photo";

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

// Shows the photo and lets people drag over faces and number plates.
// "canvas" holds the only copy of the original, and never leaves this step.
export default function HideFaces({ original, canvasRef, onChange }) {
  const { t } = useWords();
  const [areas, setAreas] = useState([]);
  const [drag, setDrag] = useState(null); // the area being drawn, in photo pixels
  const [aim, setAim] = useState(null); // the keyboard's box
  const start = useRef(null);

  const { width, height } = original;
  useEffect(() => {
    const ctx = canvasRef.current.getContext("2d");
    ctx.drawImage(original, 0, 0);
    areas.forEach((a) => blurArea(ctx, a));
  }, [original, areas, canvasRef]);

  const point = (e) => {
    const box = canvasRef.current.getBoundingClientRect();
    return { x: clamp(((e.clientX - box.left) / box.width) * width, 0, width), y: clamp(((e.clientY - box.top) / box.height) * height, 0, height) };
  };
  const area = (a, b) => {
    const x = Math.floor(Math.min(a.x, b.x)), y = Math.floor(Math.min(a.y, b.y));
    return { x, y, w: Math.min(width - x, Math.ceil(Math.abs(a.x - b.x))), h: Math.min(height - y, Math.ceil(Math.abs(a.y - b.y))) };
  };
  const bigEnough = (a) => a.w >= width * 0.012 && a.h >= height * 0.012;

  function down(e, corner) {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    // Pulling the round handle changes the last area. Dragging anywhere else starts a new one.
    start.current = corner ? { x: corner.x, y: corner.y, resize: true } : point(e);
    setDrag(corner || null);
  }
  function move(e) {
    if (start.current) setDrag(area(start.current, point(e)));
  }
  function up() {
    if (start.current && drag && bigEnough(drag)) {
      setAreas(start.current.resize ? [...areas.slice(0, -1), drag] : [...areas, drag]);
    }
    start.current = null;
    setDrag(null);
  }

  function keys(e) {
    const step = Math.round(width / 40);
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    const box = aim || { x: Math.round(width * 0.4), y: Math.round(height * 0.4), w: Math.round(width * 0.2), h: Math.round(height * 0.2) };
    if (by) {
      e.preventDefault();
      setAim(e.shiftKey
        ? { ...box, w: clamp(box.w + by[0], step, width - box.x), h: clamp(box.h + by[1], step, height - box.y) }
        : { ...box, x: clamp(box.x + by[0], 0, width - box.w), y: clamp(box.y + by[1], 0, height - box.h) });
    } else if ((e.key === "Enter" || e.key === " ") && aim) {
      e.preventDefault();
      setAreas([...areas, aim]);
      setAim(null);
    } else if (e.key === "Escape") setAim(null);
  }

  const place = (a) => ({ left: `${(a.x / width) * 100}%`, top: `${(a.y / height) * 100}%`, width: `${(a.w / width) * 100}%`, height: `${(a.h / height) * 100}%` });
  const shown = drag || areas.at(-1);

  return (
    <>
      <div className={`hide-box ${width > height ? "short" : ""} ${drag ? "drawing" : ""}`}>
        <div className="hide-frame">
          <canvas
            ref={canvasRef} width={width} height={height} tabIndex={0} role="application" aria-label={t("report.hideLabel")} aria-describedby="hide-keys"
            onPointerDown={(e) => down(e)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} onBlur={() => setAim(null)}
          />
          {shown && !aim && (
            <span className="hide-area" style={place(shown)}>
              {!drag && <span className="hide-grip" onPointerDown={(e) => down(e, shown)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />}
              {drag && <span className="hide-grip" />}
            </span>
          )}
          {aim && <span className="hide-area aim" style={place(aim)} />}
        </div>
        <div className="hide-tools">
          <button type="button" className="pill" disabled={!areas.length} onClick={() => setAreas(areas.slice(0, -1))}>{t("report.undo")}</button>
          <button type="button" className="pill" onClick={onChange}>{t("report.changePhoto")}</button>
        </div>
      </div>
      <p id="hide-keys" className="hidden-text">{t("report.hideKeys")}</p>
      <p className="hidden-text" role="status">{areas.length > 0 && t("report.hidden", { n: areas.length })}</p>
    </>
  );
}
