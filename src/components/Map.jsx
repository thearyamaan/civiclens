import { createContext, use, useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useWords } from "../i18n";
import { hasPin, metresBetween } from "../places";
import { Mark, Photo } from "./ui";

// The map code and its styles are only downloaded when a page shows a map.
async function loadMap() {
  const [gl, worker, { loadCivicStyle }] = await Promise.all([
    import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"), import("../map-style"), import("maplibre-gl/dist/maplibre-gl.css"),
  ]);
  gl.setWorkerUrl(worker.default);
  return { gl, loadCivicStyle };
}

const DWARKA = [77.0585, 28.583];
const Current = createContext(null);

export function MapBox({ className = "map-box", label, center, zoom = 12.7, onFail, onTap, onReady, children }) {
  const { lang } = useWords();
  const box = useRef(null);
  const [live, setLive] = useState(null);
  const fail = useEffectEvent((err) => { console.warn("Map:", err?.message || err); onFail?.(); });
  const tap = useEffectEvent((at) => onTap?.(at));
  const ready = useEffectEvent((map) => onReady?.(map));
  const start = useEffectEvent(() => ({ center: center ? [center.lng, center.lat] : DWARKA, zoom }));

  useEffect(() => {
    let map = null;
    let gone = false;
    const slow = setTimeout(() => { if (!map?.isStyleLoaded()) fail(new Error("too slow")); }, 20000);
    (async () => {
      const { gl, loadCivicStyle } = await loadMap();
      const style = await loadCivicStyle(lang);
      if (gone) return;
      map = new gl.Map({ container: box.current, style, ...start(), attributionControl: false, dragRotate: false, pitchWithRotate: false, cooperativeGestures: false });
      map.touchZoomRotate.disableRotation();
      map.addControl(new gl.AttributionControl({ compact: false }), "bottom-right");
      map.on("click", (e) => tap({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
      map.once("load", () => clearTimeout(slow));
      setLive({ map, gl });
      ready({ map, gl });
    })().catch((err) => { clearTimeout(slow); if (!gone) fail(err); });
    return () => { gone = true; clearTimeout(slow); setLive(null); map?.remove(); };
  }, [lang]);

  return (
    <div className={className} role="region" aria-label={label}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {live && <Current value={live}>{children}</Current>}
    </div>
  );
}

// One marker. React draws what's inside it, so people's words are never treated as code.
export function Marker({ at, anchor = "center", draggable = false, onMoved, children }) {
  const { map, gl } = use(Current);
  const [holder] = useState(() => document.createElement("div"));
  const marker = useRef(null);
  const moved = useEffectEvent((p) => onMoved?.({ lat: p.lat, lng: p.lng }));

  useEffect(() => {
    const m = new gl.Marker({ element: holder, anchor, draggable }).setLngLat([0, 0]).addTo(map);
    // The library calls every marker "Map marker". Ours have their own names.
    holder.removeAttribute("aria-label");
    holder.removeAttribute("role");
    holder.removeAttribute("tabindex");
    m.on("dragend", () => moved(m.getLngLat()));
    marker.current = m;
    return () => { m.remove(); marker.current = null; };
  }, [map, gl, holder, anchor, draggable]);

  useEffect(() => { marker.current?.setLngLat([at.lng, at.lat]); }, [at.lat, at.lng, map, gl, anchor, draggable]);
  return createPortal(children, holder);
}

// A pin people can drag, tap into place, or move with the arrow keys.
export function DropPin({ at, onMoved }) {
  const { t } = useWords();
  const { map } = use(Current);
  const keys = (e) => {
    const step = e.shiftKey ? 40 : 6;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const p = map.project([at.lng, at.lat]);
    const next = map.unproject([p.x + by[0], p.y + by[1]]);
    onMoved({ lat: next.lat, lng: next.lng });
  };
  return (
    <Marker at={at} draggable onMoved={onMoved}>
      <button type="button" className="drop" aria-label={t("report.pinLabel")} onKeyDown={keys} onClick={(e) => e.stopPropagation()} />
    </Marker>
  );
}

export function PhotoPin({ report, chosen, onPick, anchor }) {
  const { t, title, place } = useWords();
  return (
    <Marker at={report} anchor={anchor}>
      <button type="button" className={`map-pin ${chosen ? "chosen" : ""}`} aria-pressed={chosen} aria-label={`${title(report)}, ${place(report)}, ${t(`status.${report.status}`)}`} onClick={(e) => { e.stopPropagation(); onPick?.(report); }}>
        <Photo report={report} decorative />
        <Mark status={report.status} big />
      </button>
    </Marker>
  );
}

// Reports can be far apart, even in different cities. Start where most of them are.
// eslint-disable-next-line react/only-export-components
export function busiestArea(reports) {
  const pinned = reports.filter(hasPin);
  let best = [];
  for (const r of pinned) {
    const near = pinned.filter((other) => metresBetween(r, other) < 5000);
    if (near.length > best.length) best = near;
  }
  return best;
}

// eslint-disable-next-line react/only-export-components
export function showAll({ map, gl }, reports, padding, maxZoom = 14.2) {
  if (!reports.length) return;
  const bounds = new gl.LngLatBounds();
  reports.forEach((r) => bounds.extend([r.lng, r.lat]));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  map.fitBounds(bounds, { padding, maxZoom, duration: still ? 0 : 500 });
}
