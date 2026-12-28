import { CATEGORIES, DEPARTMENTS, SEVERITIES } from "./ai";

export const STATUSES = ["Open", "In Progress", "Waiting for check", "Resolved"];

// Some old reports have an emoji saved in front of the category.
const pick = (value, list, other) => list.find((item) => String(value ?? "").trim().endsWith(item)) || other;
const photo = (value) => (typeof value === "string" && value.startsWith("data:image/") ? value : null);
const words = (value) => (typeof value === "string" ? value.trim() : "");
const DAY = 86400000;

export const publicName = (name) => (words(name) && !words(name).includes("@") ? words(name) : "");

// Turns a saved report, old or new, into one shape the app can rely on.
export function toReport(id, d) {
  const status = pick(d.status, STATUSES, "Open");
  const createdAt = d.createdAt?.toDate?.() || null;
  const ai = d.ai && typeof d.ai === "object" ? d.ai : null;
  return {
    id,
    title: words(d.title) || words(d.summary) || words(d.description),
    titleHi: words(d.titleHi),
    description: words(d.description),
    place: words(d.location),
    lat: Number.isFinite(d.latitude) ? d.latitude : null,
    lng: Number.isFinite(d.longitude) ? d.longitude : null,
    pinBy: d.pinBy || null,
    category: pick(d.category, CATEGORIES, "Other"),
    severity: pick(d.severity, SEVERITIES, "Medium"),
    department: pick(d.department, DEPARTMENTS, "Public Works"),
    status,
    fixed: status === "Resolved",
    checked: d.checked === true,
    thumb: photo(d.thumb) || photo(d.imageBase64),
    oldPhoto: photo(d.imageBase64),
    repairThumb: photo(d.repairThumb),
    fixedBy: d.fixedBy || null,
    votes: Number(d.votes) || 0,
    voters: Array.isArray(d.voters) ? d.voters : [],
    by: d.reportedBy || null,
    byName: publicName(d.reportedByName),
    classifiedBy: d.classifiedBy || null,
    ai,
    sample: d.sample === true,
    createdAt,
    days: createdAt ? Math.max(0, Math.floor((Date.now() - createdAt) / DAY)) : 0,
  };
}

export const isMine = (report, user) => Boolean(user && (report.by === user.uid || report.voters.includes(user.uid)));
export const canCheckFix = (report, user) => report.status === "Waiting for check" && isMine(report, user) && report.fixedBy !== user.uid;

// Longest wait first, then the fixed ones.
export const byWait = (a, b) => a.fixed - b.fixed || (a.createdAt || 0) - (b.createdAt || 0);

export const keptAnswer = (r) => ["category", "severity", "department"].every((field) => r.ai[field] === r[field]);
