import { useEffect, useRef } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useWords } from "../i18n";
import { useApp } from "../state";

const MARK = { Open: "", "In Progress": "progress", "Waiting for check": "check", Resolved: "fixed" };

export const Tick = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="3" aria-hidden="true"><path d="m3 8.500 3.500 3.500L13 4.500" /></svg>
);

export const Mark = ({ status, big }) => (
  <span className={`mark ${MARK[status]} ${big ? "big" : ""}`} aria-hidden="true">{status === "Resolved" && <Tick />}</span>
);

export function Status({ report }) {
  const { t } = useWords();
  return <span className="status"><Mark status={report.status} />{t(`status.${report.status}`)}</span>;
}

export const Camera = ({ size = 31, color = "#FFB21E" }) => (
  <svg width={size} height={size * 0.87} viewBox="0 0 25 22" fill="none" stroke={color} strokeWidth="2.3" strokeLinejoin="round" aria-hidden="true"><path d="M2 6h5l2-3.500h7L18 6h5v14H2z" /><circle cx="12.500" cy="12.500" r="4" /></svg>
);

export const Glass = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#1C1710" strokeWidth="2.6" aria-hidden="true"><circle cx="8.500" cy="8.500" r="6" /><path d="m13 13 5 5" /></svg>
);

// A report's small photo, or a plain shape when it has none.
export function Photo({ report, className = "", decorative }) {
  const { t, title } = useWords();
  if (!report.thumb) return <span className={`no-photo ${className}`} aria-hidden="true"><Camera size={28} color="#554B3C" /></span>;
  return <img className={`photo ${className}`} src={report.thumb} alt={decorative ? "" : t("photoOf", { title: title(report) })} />;
}

export const Title = ({ report, className = "" }) => {
  const { t, title } = useWords();
  return <><span className={`${className} ${report.fixed ? "struck" : ""}`}>{title(report)}</span>{report.sample && <> <span className="tag">{t("sample")}</span></>}</>;
};

export function Notice({ children, role = "status" }) {
  return (
    <div className="notice" role={role}>
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="#1C1710" strokeWidth="2.6" aria-hidden="true"><circle cx="11" cy="11" r="9" /><path d="M11 6v6.500M11 14.500v2" /></svg>
      <div>{children}</div>
    </div>
  );
}

export const Dots = () => <span className="dots" aria-hidden="true"><i /><i /><i /></span>;

export function Loading() {
  const { t } = useWords();
  return <p className="wait" role="status"><Dots /><span>{t("loading")}</span></p>;
}

export function Languages() {
  const { t, lang, setLang } = useWords();
  return (
    <div className="langs" role="group" aria-label={t("nav.language")}>
      <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
      <button type="button" lang="hi" aria-pressed={lang === "hi"} onClick={() => setLang("hi")}>हिन्दी</button>
    </div>
  );
}

export function Nav({ className = "" }) {
  const { t } = useWords();
  const { user, authority, logOut } = useApp();
  return (
    <nav className={`nav ${className}`} aria-label={t("nav.label")}>
      <NavLink to="/mine">{t("nav.mine")}</NavLink>
      <NavLink to="/scoreboard">{t("nav.score")}</NavLink>
      {authority && <NavLink to="/desk">{t("nav.desk")}</NavLink>}
      {user ? <button type="button" onClick={logOut}>{t("nav.logout")}</button> : <NavLink to="/login">{t("nav.login")}</NavLink>}
    </nav>
  );
}

export function Back({ to, onClick, children }) {
  const arrow = <svg width="20" height="20" viewBox="0 0 22 22" fill="none" stroke="#1C1710" strokeWidth="2.6" aria-hidden="true"><path d="M13.500 4 6.500 11l7 7" /></svg>;
  return to ? <Link className="back" to={to}>{arrow}{children}</Link> : <button type="button" className="back" onClick={onClick}>{arrow}{children}</button>;
}

// Every page except Home. "wide" pages sit side by side on big screens.
export function Page({ yellow, wide, roomy, back, children }) {
  const { t } = useWords();
  return (
    <div className={`page ${yellow ? "yellow-page" : ""}`}>
      <a className="skip" href="#main">{t("skip")}</a>
      <header className="topbar">
        <Link className="brand" lang="en" to="/">CivicLens</Link>
        <div><Languages /><Nav /></div>
      </header>
      <main id="main" tabIndex={-1} className={`main ${wide ? "wide" : "column"} ${roomy ? "roomy" : ""}`}>
        {back}
        {children}
      </main>
    </div>
  );
}

// A page's main heading takes the focus when the page opens, so screen readers start there.
export function Heading({ className = "", size = "big", children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return <h1 ref={ref} tabIndex={-1} className={`${size} ${className}`} {...rest}>{children}</h1>;
}

export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

// Runs something only for people with an account. Others go to the login page and come back.
// eslint-disable-next-line react/only-export-components
export function useNeedsLogin() {
  const { user } = useApp();
  const go = useNavigate();
  const { pathname } = useLocation();
  return (work) => (user ? work() : go("/login", { state: { next: pathname } }));
}

// A short list of choices, for the yellow words.
export function Choose({ title, options, value, onPick, onClose }) {
  const { t } = useWords();
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className="dialog" aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <h2>{title}</h2>
      <div className="options">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} autoFocus={o.value === value} onClick={() => { onPick(o.value); ref.current.close(); }}><span className="cap">{o.label}</span></button>
        ))}
      </div>
      <button type="button" className="btn line small gap" onClick={() => ref.current.close()}>{t("close")}</button>
    </dialog>
  );
}
