import { useEffect, useState } from "react";
import { watchHistory } from "../data";
import { useWords } from "../i18n";
import { Mark } from "./ui";

// Every status change with its date. Old reports have no saved history, so we only show what we know.
export default function History({ report, last }) {
  const { t, date } = useWords();
  const [events, setEvents] = useState(null);
  useEffect(() => watchHistory(report.id, setEvents), [report.id, report.status]);

  const department = t(`department.${report.department}`);
  const words = (status, before) => {
    if (status === "In Progress") return t("issue.picked", { department });
    if (status === "Waiting for check") return t("issue.repaired", { department });
    if (status === "Resolved") return t("issue.confirmed");
    return t(before === "Waiting for check" ? "issue.reopened" : "issue.backToOpen");
  };

  const lines = [{ id: "first", at: report.createdAt, text: t(report.ai ? "issue.reportedAI" : "issue.reported"), status: "Open" }];
  let before = "Open";
  (events || []).forEach((e, i) => {
    if (i === 0 && e.status === "Open") return; // the same moment as "Reported"
    lines.push({ id: e.id, at: e.at, text: words(e.status, before), status: e.status });
    before = e.status;
  });
  if (events && before !== report.status) {
    lines.push({ id: "now", at: null, text: report.fixed ? t("neverChecked") : words(report.status, before), status: report.status });
  }
  if (last) lines.splice(-1, 1, { id: "last", text: last, status: "Open" });

  return (
    <ol className="steps">
      {lines.map((l, i) => (
        <li key={l.id} className={i === lines.length - 1 ? "now" : ""}>
          <Mark status={i === lines.length - 1 ? l.status : "Resolved"} />
          <span>{l.text}{!last && (l.at ? <time dateTime={l.at.toISOString()}>{date(l.at)}</time> : <span className="when">{t("issue.noDate")}</span>)}</span>
        </li>
      ))}
    </ol>
  );
}
