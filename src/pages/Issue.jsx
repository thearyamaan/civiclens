import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { getPhotos, setStatus } from "../data";
import { useWords } from "../i18n";
import { hasPin, mapLink } from "../places";
import { canCheckFix, isMine } from "../report";
import { useAction, useApp } from "../state";
import History from "../components/History";
import Join from "../components/Join";
import { Back, Heading, Loading, Notice, Page, Photo, Status, Title } from "../components/ui";

export default function Issue() {
  const { id } = useParams();
  const { t } = useWords();
  const { reports, trouble } = useApp();
  const report = reports?.find((r) => r.id === id);
  if (!report) return <Page back={<Back to="/">{t("nav.map")}</Back>}>{reports ? <Heading className="l">{t("issue.missing")}</Heading> : trouble ? <Notice role="alert">{t(`error.${trouble}`)}</Notice> : <Loading />}</Page>;
  return <Details report={report} />;
}

function Details({ report }) {
  const { t, line, place, title } = useWords();
  const { user, authority } = useApp();
  const { state } = useLocation();
  const [photos, setPhotos] = useState([]);
  const { busy, error, run } = useAction();

  useEffect(() => {
    let gone = false;
    getPhotos(report.id).then((list) => { if (!gone) setPhotos(list); }).catch(() => { /* the small photo is still there */ });
    return () => { gone = true; };
  }, [report.id, report.status, report.votes]);

  const main = photos.find((p) => p.kind === "report");
  const joined = photos.filter((p) => p.kind === "joined");
  const repair = photos.findLast((p) => p.kind === "repair");
  const showRepair = ["Waiting for check", "Resolved"].includes(report.status) && (repair?.image || report.repairThumb);
  const where = hasPin(report)
    ? <>{place(report)}<br /><a href={mapLink(report)} target="_blank" rel="noreferrer">{t("issue.openMap")}</a></>
    : <>{report.place && <>{report.place}<br /></>}{t("noPin")}</>;

  return (
    <Page wide back={<Back to="/">{t("nav.map")}</Back>}>
      <div className="split">
        <div className="stack">
          {main || report.thumb ? <img className="issue-photo" src={main?.image || report.oldPhoto || report.thumb} alt={t("photoOf", { title: title(report) })} /> : <Photo report={report} className="shot" />}
          {showRepair && <figure className="stack" style={{ gap: 8 }}><img className="issue-photo" src={repair?.image || report.repairThumb} alt={t("issue.repair")} /><figcaption className="inset"><strong>{t("issue.repair")}</strong></figcaption></figure>}
          {joined.length > 0 && <><h2 className="h-small inset">{t("issue.morePhotos")}</h2><div className="strip">{joined.map((p) => <img key={p.id} src={p.image} alt={t("photoOf", { title: title(report) })} />)}</div></>}
        </div>
        <div className="stack gap-narrow">
          {state?.thanks && <Notice>{t(state.thanks)}</Notice>}
          <Status report={report} />
          <Heading><Title report={report} /></Heading>
          <p style={{ fontWeight: 600 }}>{line(report)}{!report.fixed && ` ${t("waiting", { n: report.days })}`}</p>
          {canCheckFix(report, user) && <Link className="btn" to={`/issue/${report.id}/check`}>{t("issue.check")}</Link>}
          {report.votes > 0 && <p className="quiet">{t("join.count", { n: report.votes })}</p>}
          <div><Join report={report} />{user && report.voters.includes(user.uid) && !report.fixed && <p className="row-note" style={{ marginTop: 8 }}>{t("join.thanks")}</p>}</div>
          {isMine(report, user) && !report.fixed && <Link className="btn line" to={`/issue/${report.id}/complaint`}>{t("issue.complaint")}</Link>}
          {report.description && report.description !== title(report) && <div><h2 className="h-small">{t("issue.words")}</h2><p style={{ marginTop: 8 }}>{report.description}</p></div>}
          <dl className="facts">
            <div><dt>{t("issue.location")}</dt><dd>{where}</dd></div>
            <div><dt>{t("issue.severity")}</dt><dd className="cap">{t(`severity.${report.severity}`)}</dd></div>
            <div><dt>{t("issue.department")}</dt><dd>{t(`department.${report.department}`)}</dd></div>
            <div><dt>{t("issue.reporter")}</dt><dd>{report.sample ? t("sample") : report.byName || t("citizen")}</dd></div>
          </dl>
          <h2 className="h-small gap-narrow">{t("issue.history")}</h2>
          <History report={report} />
          {authority && !report.fixed && (
            <div className="stack">
              <h2 className="h-small">{t("desk.title")}</h2>
              {report.status === "Waiting for check" ? <p>{t("desk.waiting")}</p> : (
                <div className="pair">
                  <Link className="btn small" to={`/issue/${report.id}/repair`}>{t("desk.repair")}</Link>
                  <button type="button" className="btn line small" disabled={busy} onClick={() => run(() => setStatus(user, report.id, report.status === "Open" ? "In Progress" : "Open"))}>{t(report.status === "Open" ? "desk.pick" : "desk.release")}</button>
                </div>
              )}
              {error && <Notice role="alert">{t(error)}</Notice>}
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
