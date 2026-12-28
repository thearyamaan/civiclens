import { DEPARTMENTS } from "../ai";
import { useWords } from "../i18n";
import { keptAnswer } from "../report";
import { useApp } from "../state";
import { Back, Heading, Loading, Notice, Page } from "../components/ui";

const BAR = { Resolved: "fixed", "Waiting for check": "progress", "In Progress": "progress", Open: "" };
const ORDER = ["Resolved", "Waiting for check", "In Progress", "Open"];

export default function Scoreboard() {
  const { t } = useWords();
  const { reports, trouble } = useApp();
  const departments = DEPARTMENTS
    .map((name) => {
      const list = (reports || []).filter((r) => r.department === name).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
      return { name, list, fixed: list.filter((r) => r.fixed).length };
    })
    .filter((d) => d.list.length)
    .sort((a, b) => b.list.length - a.list.length);
  // Only real reports that the AI sorted. Keyword-sorted and sample reports are left out.
  const sorted = (reports || []).filter((r) => r.ai && !r.sample);
  const kept = sorted.filter(keptAnswer).length;
  const samples = departments.reduce((n, d) => n + d.list.filter((r) => r.sample).length, 0);

  return (
    <Page yellow wide roomy back={<Back to="/">{t("nav.map")}</Back>}>
      <div className="split">
        <Heading className="xl" style={{ marginTop: 8 }}>{t("score.title")}</Heading>
        <div className="gap-narrow">
          {!reports && (trouble ? <Notice role="alert">{t(`error.${trouble}`)}</Notice> : <Loading />)}
          {reports && !reports.length && <p>{t("home.none")}</p>}
          <div className="stack" style={{ gap: 18 }}>
            {departments.map(({ name, list, fixed }) => {
              const words = t("score.fixed", { fixed, total: list.length });
              return (
                <section key={name}>
                  <div className="dept-head"><h2>{t(`department.${name}`)}</h2><span>{words}</span></div>
                  <div className="bars" aria-hidden="true">{list.map((r) => <i key={r.id} className={BAR[r.status]} />)}</div>
                </section>
              );
            })}
          </div>
          {departments.length > 0 && (
            <div className="key" style={{ marginTop: 18 }}>
              <span><i className="fixed" aria-hidden="true" />{t("status.Resolved")}</span>
              <span><i className="progress" aria-hidden="true" />{t("status.In Progress")}</span>
              <span><i aria-hidden="true" />{t("status.Open")}</span>
            </div>
          )}
          {samples > 0 && <p className="samples">{t("samples", { n: samples })}</p>}
          {reports && (
            <div className="push" style={{ paddingTop: 34 }}>
              <div className="white-card">
                <h2>{sorted.length ? t("score.kept", { kept, n: sorted.length }) : t("score.keptNone")}</h2>
                <p style={{ color: "var(--quiet)" }}>{t(sorted.length ? "score.keptNote" : "score.keptNoneNote")}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
