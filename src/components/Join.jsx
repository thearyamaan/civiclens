import { useWords } from "../i18n";
import { joinReport } from "../data";
import { useAction, useApp } from "../state";
import { Notice, useNeedsLogin } from "./ui";

// "I've seen this too". One vote each.
export default function Join({ report, className = "pill yellow" }) {
  const { t } = useWords();
  const { user } = useApp();
  const { busy, error, run } = useAction();
  const needsLogin = useNeedsLogin();
  if (report.fixed) return null;
  if (user && report.by === user.uid) return <p className="line">{t("join.own")}</p>;
  const joined = Boolean(user && report.voters.includes(user.uid));
  return (
    <>
      <button type="button" className={className} disabled={busy || joined} onClick={() => needsLogin(() => run(() => joinReport(user, report.id)))}>{t(joined ? "join.done" : "join.button")}</button>
      {error && <div style={{ marginTop: 10 }}><Notice role="alert">{t(error)}</Notice></div>}
    </>
  );
}
