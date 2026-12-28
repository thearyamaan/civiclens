import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useWords } from "../i18n";
import { useApp } from "../state";
import { hasPin } from "../places";
import { byWait } from "../report";
import { busiestArea, MapBox, PhotoPin, showAll } from "../components/Map";
import { Camera, Glass, Languages, Loading, Nav, Notice, Photo, Status, Title } from "../components/ui";
import Join from "../components/Join";
import { HEADLINE_PHOTOS } from "../headline";

const FILTERS = ["Open", "In Progress", "Waiting for check", "Resolved"];
const flat = (s) => (s || "").toLowerCase().normalize("NFC");

function Headline() {
  const { t } = useWords();
  const [road, holes, rubbish, piling] = t("home.headline");
  const picture = (src, width) => <img src={src} alt="" style={{ width }} />;
  return (
    <h1>
      <span>{road} {picture(HEADLINE_PHOTOS[0], "1.75em")}</span> <span>{holes}</span>{" "}
      <span>{rubbish} {picture(HEADLINE_PHOTOS[1], "1.1em")}</span> <span>{piling}</span>
    </h1>
  );
}

function Card({ report }) {
  const { t, place, line } = useWords();
  return (
    <article className="map-card">
      <Photo report={report} />
      <div>
        <h2><Link to={`/issue/${report.id}`}><Title report={report} /></Link></h2>
        <p className="where">{place(report)}</p>
        <p className="line">{line(report)}{!report.fixed && <><br />{t("waiting", { n: report.days })}</>}</p>
        <div className="act"><Join report={report} /></div>
      </div>
    </article>
  );
}

function Row({ report }) {
  const { t, place } = useWords();
  const note = [report.fixed && !report.checked && t("neverChecked"), !hasPin(report) && t("noPin")].filter(Boolean).join(". ");
  return (
    <li>
      <Link className="row" to={`/issue/${report.id}`}>
        <Photo report={report} decorative />
        <span className="row-main">
          <span className="row-title"><Title report={report} /></span>
          <span className="row-note only-narrow">{place(report)}</span>
          {note && <span className="row-note">{note}</span>}
          <span className="row-state only-narrow"><Status report={report} />{!report.fixed && t("days", { n: report.days })}</span>
        </span>
        <span className="row-place only-wide">{place(report)}</span>
        <span className="row-days only-wide">{!report.fixed && t("days", { n: report.days })}</span>
        <span className="row-state only-wide"><Status report={report} /></span>
      </Link>
    </li>
  );
}

export default function Home() {
  const { t, word } = useWords();
  const { reports, trouble, retry } = useApp();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(null);
  const [chosenId, setChosenId] = useState(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [live, setLive] = useState(null);
  const box = useRef(null);
  const search = useDeferredValue(flat(query).trim());

  const all = useMemo(() => [...(reports || [])].sort(byWait), [reports]);
  const found = useMemo(() => all.filter((r) => {
    const text = flat([r.title, r.titleHi, r.description, r.place, t(`category.${r.category}`)].join(" "));
    return search.split(/\s+/).every((w) => text.includes(w));
  }), [all, search, t]);
  const shown = useMemo(() => (filter ? found.filter((r) => r.status === filter) : found), [found, filter]);
  const pinned = useMemo(() => shown.filter(hasPin), [shown]);
  const area = useMemo(() => busiestArea(pinned), [pinned]);
  const chosen = pinned.find((r) => r.id === chosenId) || area[0];
  const fixed = all.filter((r) => r.fixed).length;
  const narrowed = Boolean(search || filter);

  // Move the map when the search or filter finds something else, not on every small change.
  const areaKey = area.map((r) => `${r.id}${r.lat}${r.lng}`).join();
  useEffect(() => {
    if (!live || !area.length) return;
    // Keep the pins clear of whatever covers the top and bottom of the map at this window size.
    const edge = (part) => box.current.querySelector(part).getBoundingClientRect();
    const map = edge(".map-box");
    const top = Math.max(0, edge(".map-over").bottom - map.top);
    const bottom = Math.max(0, map.bottom - edge(".map-card").top);
    showAll(live, area, { top: top + 62, bottom: bottom + 62, left: 90, right: 90 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, areaKey]);

  const chips = [[null, t("home.all"), found.length], ...FILTERS.map((s) => [s, t(`status.${s}`), found.filter((r) => r.status === s).length])]
    .filter(([s, , n]) => s !== "Waiting for check" || n > 0 || filter === s);
  const missing = shown.length - pinned.length;
  const samples = shown.filter((r) => r.sample).length;

  return (
    <>
      <a className="skip" href="#list">{t("home.toList")}</a>
      <main className="home-top">
        <section className="hero">
          <div className="hero-head"><Link className="brand" lang="en" to="/">CivicLens</Link><Languages /></div>
          <Nav className="only-narrow" />
          <Headline />
          <p className="hero-lead">{t("home.lead")}</p>
          <Link className="btn" to="/report"><Camera /><span>{t("home.report")}</span></Link>
          <p className="hero-note">{t("demo")}</p>
        </section>

        <section className="map-side" aria-label={t("home.mapLabel")} ref={box}>
          <div className="map-over">
            <div className="map-row">
              <label className="search">
                <Glass />
                <span className="hidden-text">{t("home.searchLabel")}</span>
                <input type="search" enterKeyHint="search" placeholder={t("home.searchHint")} value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <Nav className="only-wide" />
            </div>
            <div className="filters" role="group" aria-label={t("home.filterLabel")}>
              {chips.map(([s, label, n]) => (
                <button key={label} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>{label} {n}</button>
              ))}
            </div>
            {reports && missing > 0 && !mapFailed && <p className="map-note">{t("home.unpinned", { n: missing })}</p>}
          </div>
          {mapFailed
            ? <div className="map-failed"><Notice>{t("home.mapFailed")}</Notice></div>
            : (
              <MapBox label={t("home.mapLabel")} onFail={() => setMapFailed(true)} onReady={setLive}>
                {pinned.map((r) => <PhotoPin key={r.id} report={r} chosen={r.id === chosen?.id} onPick={(p) => setChosenId(p.id)} />)}
              </MapBox>
            )}
          {chosen && <Card report={chosen} />}
        </section>
      </main>

      <section className="list" id="list" tabIndex={-1}>
        <div className="list-head">
          <h2 aria-live="polite">
            {narrowed
              ? shown.length ? t("home.matches", { n: shown.length, word: word(shown.length) }) : t("home.noMatches")
              : reports ? (all.length ? `${t("home.count", { n: all.length, total: word(all.length) })} ${t("home.countFixed", { n: fixed, fixed: word(fixed) })}` : t("home.none")) : t("loading")}
          </h2>
          {narrowed
            ? <button type="button" className="text-btn" onClick={() => { setQuery(""); setFilter(null); }}>{t("home.showAll")}</button>
            : <span>{t("home.order")}</span>}
          {samples > 0 && <p className="samples">{t("samples", { n: samples })}</p>}
        </div>
        {trouble && (
          <div className="gap"><Notice role="alert"><p>{t(`error.${trouble}`)}</p><button type="button" className="text-btn" onClick={retry}>{t("error.retry")}</button></Notice></div>
        )}
        {!reports && !trouble && <div className="gap"><Loading /></div>}
        <ul>{shown.map((r) => <Row key={r.id} report={r} />)}</ul>
      </section>
    </>
  );
}
