import { useRef, useState } from "react";
import { useWords } from "../i18n";
import { searchPlaces } from "../places";
import { DropPin, MapBox } from "./Map";
import { Notice } from "./ui";

// Sets a real position: from the phone, from a place search, or by tapping and dragging.
export default function PinPicker({ pin, onPin, onPlace, suggestion, onSuggestion, label, query: firstQuery = "" }) {
  const { t, lang } = useWords();
  const map = useRef(null);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState(null);
  const [locating, setLocating] = useState(false);
  const [query, setQuery] = useState(firstQuery);
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState(null);

  const goTo = (at, zoom = 16) => map.current?.map.jumpTo({ center: [at.lng, at.lat], zoom });
  const put = (at) => { onPin(at); goTo(at); };

  function locate() {
    setMessage(null);
    if (!navigator.geolocation) return setMessage("report.locationFailed");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setLocating(false); put({ lat: coords.latitude, lng: coords.longitude }); },
      (err) => { setLocating(false); setMessage(err.code === 1 ? "report.locationDenied" : "report.locationFailed"); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  }

  async function search(e) {
    e.preventDefault();
    if (!query.trim() || searching) return;
    setSearching(true);
    setMessage(null);
    setFound(null);
    try {
      const places = await searchPlaces(query, lang);
      setFound(places);
      if (!places.length) setMessage("report.searchNone");
    } catch (err) {
      console.warn(err);
      setMessage("report.searchFailed");
    }
    setSearching(false);
  }

  return (
    <div className="split lean">
      <div>
        {failed
          ? <Notice>{t("report.mapFailed")}</Notice>
          : (
            <div className="pick-map">
              <MapBox
                label={label}
                center={pin || suggestion || undefined}
                zoom={pin || suggestion ? 16 : 11}
                onReady={(m) => { map.current = m; }}
                onFail={() => setFailed(true)}
                onTap={(at) => { onSuggestion?.(null); onPin(at); }}
              >
                {(pin || suggestion) && <DropPin at={pin || suggestion} onMoved={(at) => { onSuggestion?.(null); onPin(at); }} />}
              </MapBox>
            </div>
          )}
      </div>
      <div className="stack">
        {suggestion && (
          <div className="stack">
            <Notice>{t("report.photoPin")}</Notice>
            <div className="pair">
              <button type="button" className="btn small" onClick={() => { onPin(suggestion); onSuggestion(null); }}>{t("report.photoPinYes")}</button>
              <button type="button" className="btn line small" onClick={() => onSuggestion(null)}>{t("report.photoPinNo")}</button>
            </div>
          </div>
        )}
        {!suggestion && (
          <div className="pair">
            <button type="button" className="btn line small" onClick={locate} disabled={locating}>{t(locating ? "report.locating" : "report.useLocation")}</button>
            <button type="button" className="btn line small" disabled={failed} onClick={() => { const c = map.current?.map.getCenter(); if (c) onPin({ lat: c.lat, lng: c.lng }); }}>{t("report.centrePin")}</button>
          </div>
        )}
        <form onSubmit={search} role="search">
          <label className="field" htmlFor="place-search">{t("report.placeSearchLabel")}</label>
          <div className="search-line">
            <input id="place-search" className="input" type="search" enterKeyHint="search" placeholder={t("report.placeSearchHint")} value={query} onChange={(e) => setQuery(e.target.value)} />
            <button type="submit" className="btn" disabled={searching}>{t(searching ? "report.searching" : "report.search")}</button>
          </div>
          <p className="row-note gap" style={{ marginTop: 8 }}><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{t("report.searchCredit")}</a></p>
        </form>
        {message && <Notice role="alert">{t(message)}</Notice>}
        {found?.length > 0 && (
          <div className="found">
            {found.map((p) => (
              <button key={`${p.lat},${p.lng}`} type="button" onClick={() => { onSuggestion?.(null); put(p); onPlace?.(p.short); setFound(null); }}>
                <strong>{p.short}</strong><span className="quiet">{p.full}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
