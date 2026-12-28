import { Link } from "react-router-dom";
import { useWords } from "../i18n";
import { byWait, canCheckFix, isMine } from "../report";
import { useApp } from "../state";
import { Back, Heading, Loading, Notice, Page, Photo, Title } from "../components/ui";

export default function MyReports() {
  const { t, word } = useWords();
  const { user, reports, trouble } = useApp();
  const mine = (reports || []).filter((r) => isMine(r, user)).sort(byWait);
  const ask = mine.filter((r) => canCheckFix(r, user));
  const rest = mine.filter((r) => !ask.includes(r));

  const about = (r) => [
    r.fixed && !r.checked ? t("neverChecked") : t(`status.${r.status}`),
    !r.fixed && t("days", { n: r.days }),
    r.by !== user.uid && t("mine.joined"),
  ].filter(Boolean).join(", ");

  return (
    <Page back={<Back to="/">{t("nav.map")}</Back>}>
      <Heading className="xl inset" style={{ marginTop: 8 }}>
        {!reports ? t("nav.mine") : ask.length ? t("mine.needs", { n: ask.length, word: word(ask.length) }) : t(mine.length ? "mine.calm" : "mine.empty")}
      </Heading>
      {!reports && <div className="gap">{trouble ? <Notice role="alert">{t(`error.${trouble}`)}</Notice> : <Loading />}</div>}
      {reports && !mine.length && <p className="lead inset">{t("mine.emptyLead")}</p>}
      <div className="stack" style={{ marginTop: ask.length ? 22 : 0 }}>
        {ask.map((r) => (
          <Link key={r.id} className="ask-card" to={`/issue/${r.id}/check`}>
            <Photo report={r} decorative />
            <span style={{ flex: 1, minWidth: 0 }}><strong>{r.category === "Other" ? t("mine.saysOther") : t("mine.says", { category: t(`categoryIn.${r.category}`) })}</strong><span>{t("mine.look")}</span></span>
          </Link>
        ))}
      </div>
      <ul style={{ marginTop: 14 }}>
        {rest.map((r) => (
          <li key={r.id}>
            <Link className="short-row" to={`/issue/${r.id}`}>
              <Photo report={r} decorative />
              <span><strong><Title report={r} /></strong><span className="quiet">{about(r)}</span></span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="push"><Link className="btn" to="/report">{t("home.report")}</Link></div>
    </Page>
  );
}
