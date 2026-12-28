import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { answerFix, getPhotos } from "../data";
import { useWords } from "../i18n";
import { canCheckFix } from "../report";
import { useAction, useApp } from "../state";
import History from "../components/History";
import { Back, Heading, Loading, Notice, Page } from "../components/ui";

export default function CheckFix() {
  const { id } = useParams();
  const { t, title } = useWords();
  const { user, reports } = useApp();
  const go = useNavigate();
  const { busy, error, run } = useAction();
  const [photos, setPhotos] = useState([]);
  const report = reports?.find((r) => r.id === id);

  useEffect(() => {
    let gone = false;
    getPhotos(id).then((list) => { if (!gone) setPhotos(list); }).catch(() => { /* the small photos are still there */ });
    return () => { gone = true; };
  }, [id]);

  const back = <Back to="/mine">{t("nav.mine")}</Back>;
  if (!report) return <Page yellow back={back}>{reports ? <Heading className="l">{t("issue.missing")}</Heading> : <Loading />}</Page>;
  if (!busy && !canCheckFix(report, user)) return <Page yellow back={back}><div className="gap"><Notice>{t("check.notYou")}</Notice></div></Page>;

  const answer = (fixed) => run(async () => {
    await answerFix(user, id, fixed);
    go(`/issue/${id}`, { replace: true, state: { thanks: fixed ? "issue.fixedThanks" : "issue.brokenThanks" } });
  });
  const before = photos.find((p) => p.kind === "report")?.image || report.oldPhoto || report.thumb;
  const after = photos.findLast((p) => p.kind === "repair")?.image || report.repairThumb;

  return (
    <Page yellow wide back={back}>
      <div className="split">
        <div>
          <Heading className="inset">{t("check.title", { department: t(`department.${report.department}`) })} <span className="nowrap own-line">{t("check.question")}</span></Heading>
          <div className="before-after" style={{ marginTop: 24 }}>
            <figure>{before ? <img className="photo" src={before} alt={t("photoOf", { title: title(report) })} /> : <div className="no-photo" />}<figcaption>{t(report.by === user.uid ? "check.yours" : "check.first")}</figcaption></figure>
            <figure>{after ? <img className="photo" src={after} alt={t("issue.repair")} /> : <div className="no-photo">{t("issue.repair")}</div>}<figcaption>{t("check.theirs")}</figcaption></figure>
          </div>
        </div>
        <div className="stack gap-narrow" style={{ flex: 1 }}>
          <History report={report} last={t("check.waiting")} />
          {error && <Notice role="alert">{t(error)}</Notice>}
          <div className="push buttons">
            <button type="button" className="btn" disabled={busy} onClick={() => answer(true)}>{t("check.yes")}</button>
            <button type="button" className="btn line" disabled={busy} onClick={() => answer(false)}>{t("check.no")}</button>
          </div>
        </div>
      </div>
    </Page>
  );
}
