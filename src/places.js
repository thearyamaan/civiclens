// Cities, official complaint offices, distances and place search.

// Simplified city outlines, [longitude, latitude]. © OpenStreetMap contributors, ODbL.
const DELHI = [[76.839,28.583],[76.846,28.55],[76.887,28.52],[76.885,28.501],[76.907,28.514],[76.953,28.505],[76.978,28.521],[77.01,28.515],[77.017,28.521],[77.002,28.533],[77.013,28.541],[77.046,28.517],[77.08,28.518],[77.12,28.495],[77.112,28.473],[77.128,28.443],[77.163,28.429],[77.171,28.406],[77.218,28.41],[77.25,28.425],[77.246,28.454],[77.233,28.459],[77.243,28.479],[77.29,28.496],[77.314,28.483],[77.345,28.513],[77.293,28.576],[77.341,28.605],[77.34,28.624],[77.317,28.638],[77.331,28.713],[77.291,28.706],[77.291,28.723],[77.256,28.739],[77.259,28.753],[77.238,28.759],[77.221,28.779],[77.228,28.785],[77.207,28.787],[77.202,28.814],[77.219,28.811],[77.224,28.822],[77.214,28.856],[77.175,28.859],[77.158,28.837],[77.145,28.838],[77.14,28.862],[77.122,28.858],[77.083,28.883],[77.075,28.867],[77.058,28.868],[77.04,28.832],[76.994,28.84],[76.98,28.821],[76.966,28.828],[76.962,28.815],[76.949,28.816],[76.942,28.799],[76.956,28.768],[76.944,28.754],[76.96,28.73],[76.948,28.712],[76.968,28.699],[76.955,28.67],[76.937,28.67],[76.925,28.65],[76.942,28.627],[76.935,28.618],[76.919,28.631],[76.889,28.632],[76.865,28.586],[76.839,28.583]];
const BENGALURU = [[77.46,12.905],[77.468,12.888],[77.473,12.898],[77.477,12.896],[77.485,12.872],[77.523,12.871],[77.524,12.84],[77.554,12.848],[77.587,12.833],[77.596,12.849],[77.639,12.865],[77.65,12.852],[77.673,12.868],[77.687,12.906],[77.726,12.907],[77.765,12.929],[77.765,12.959],[77.784,12.967],[77.774,13.013],[77.769,13.003],[77.736,13.008],[77.724,13.034],[77.701,13.025],[77.684,13.033],[77.679,13.063],[77.643,13.087],[77.65,13.105],[77.637,13.106],[77.631,13.126],[77.574,13.142],[77.556,13.1],[77.524,13.093],[77.518,13.074],[77.493,13.074],[77.491,13.045],[77.48,13.049],[77.468,12.987],[77.473,12.94],[77.484,12.934],[77.46,12.905]];

function inside(outline, lat, lng) {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export const hasPin = (r) => Number.isFinite(r?.lat) && Number.isFinite(r?.lng);

// The pin decides. Without one, only the city's own name in the address counts.
export function cityOf(report) {
  if (hasPin(report)) {
    if (inside(DELHI, report.lat, report.lng)) return "delhi";
    if (inside(BENGALURU, report.lat, report.lng)) return "bengaluru";
    return null;
  }
  const place = report.place || "";
  if (/\bdelhi\b|दिल्ली/i.test(place)) return "delhi";
  if (/\b(bengaluru|bangalore)\b|बेंगलुरु|बैंगलोर/i.test(place)) return "bengaluru";
  return null;
}

// Each site was opened on 28 December 2026, except PWD, which refuses visitors from outside India.
// Its address comes from the department's own home page, as saved by the Wayback Machine in October 2026.
// Bengaluru's city and water sites could not be opened, so those offices have a phone number only.
const OFFICES = {
  pwd: { name: "PWD Sewa", url: "https://www.pwddelhi.gov.in/sewa", phone: "1908" },
  mcd: { name: "MCD", url: "https://mcdonline.nic.in/portal", phone: "155305" },
  djb: { name: "Delhi Jal Board", url: "https://delhijalboard.delhi.gov.in/", phone: "1916" },
  blrCity: { nameKey: "office.bengaluruCity", phone: "1533" },
  bwssb: { name: "BWSSB", phone: "1916" },
  bescom: { name: "BESCOM", url: "https://bescom.co.in/", phone: "1912" },
};

const FLOOD = /flood|water ?log|बाढ़|जलभराव|पानी भर/i;
const LANE = /\b(lane|gali|gully)\b|गली/i;

// The official place for a report, or null when only "copy" and "share" make sense.
export function officeFor(report) {
  const { category, department } = report;
  const words = `${report.title || ""} ${report.description || ""} ${report.place || ""}`;
  const water = category === "Water Leakage" || category === "Sewage";
  const city = cityOf(report);
  if (city === "delhi") {
    if (water) return OFFICES.djb;
    if (["Garbage", "Streetlight", "Tree Hazard"].includes(category)) return OFFICES.mcd;
    if (["Pothole", "Road Damage"].includes(category)) return LANE.test(words) ? OFFICES.mcd : OFFICES.pwd;
    return FLOOD.test(words) ? OFFICES.pwd : null;
  }
  if (city === "bengaluru") {
    if (water) return OFFICES.bwssb;
    if (["Garbage", "Streetlight", "Tree Hazard", "Pothole", "Road Damage"].includes(category) || FLOOD.test(words)) return OFFICES.blrCity;
    return department === "Electricity Board" ? OFFICES.bescom : null;
  }
  return null;
}

export const mapLink = ({ lat, lng }) => `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=18/${lat.toFixed(6)}/${lng.toFixed(6)}`;

export function metresBetween(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

// ---- Place search, by OpenStreetMap's Nominatim ----
// Its rules: https://operations.osmfoundation.org/policies/nominatim/
// Only when someone presses search, at most one request a second, and answers are kept and reused.

let nextFree = 0;

export async function searchPlaces(query, lang) {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 120);
  if (!q) return [];
  const key = `place:${lang}:${q.toLowerCase()}`;
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch { /* storage is off, so just ask again */ }

  const wait = nextFree - Date.now();
  nextFree = Math.max(Date.now(), nextFree) + 1100;
  if (wait > 0) await new Promise((done) => setTimeout(done, wait));

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ format: "jsonv2", limit: "5", countrycodes: "in", "accept-language": lang, q });
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Place search failed: ${res.status}`);
  const places = (await res.json())
    .map((p) => ({ lat: Number(p.lat), lng: Number(p.lon), full: String(p.display_name), short: String(p.display_name).split(", ").slice(0, 2).join(", ") }))
    .filter(hasPin);
  try { localStorage.setItem(key, JSON.stringify(places)); } catch { /* full or off */ }
  return places;
}
