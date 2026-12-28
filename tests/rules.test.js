// Checks firestore.rules in the Firebase emulator. Run with: npm run test:rules
// The project name starts with "demo-", so this can never reach the live database.
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import {
  addDoc, arrayUnion, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, increment, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch,
} from "firebase/firestore";

const JPEG = "data:image/jpeg;base64,AAAA";
let env;
const as = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-civiclens", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
});
after(() => env.cleanup());

// asha reported "one". ravi joined it. boss and boss2 are authorities. zoya is anyone else.
const old = { title: "Broken pipe", status: "Open", votes: 1, voters: ["ravi"], reportedBy: "asha", category: "Water Leakage", createdAt: Timestamp.fromMillis(1) };
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    for (const uid of ["asha", "ravi", "zoya"]) await setDoc(doc(db, "users", uid), { name: uid, email: `${uid}@example.com`, role: "citizen" });
    for (const uid of ["boss", "boss2"]) await setDoc(doc(db, "users", uid), { name: uid, role: "authority" });
    await setDoc(doc(db, "issues/one"), old);
    await setDoc(doc(db, "issues/waiting"), { ...old, status: "Waiting for check", checked: false, fixedBy: "boss", repairPhoto: "r1", lastEvent: "h1" });
    await setDoc(doc(db, "issues/fixed"), { ...old, status: "Resolved" });
    await setDoc(doc(db, "issues/pinned"), { ...old, latitude: 28.5, longitude: 77 });
    await setDoc(doc(db, "issues/again"), { ...old, status: "In Progress", checked: false, fixedBy: "boss", repairPhoto: "gone", lastEvent: "h1" });
    await setDoc(doc(db, "issues/one/history/old"), { status: "In Progress", by: "boss", at: Timestamp.fromMillis(1) });
    await setDoc(doc(db, "issues/one/photos/oldfix"), { image: JPEG, kind: "repair", by: "boss", createdAt: Timestamp.fromMillis(1) });
    await setDoc(doc(db, "issues/bare"), { title: "Very old", status: "Open", reportedBy: "asha" });
    await setDoc(doc(db, "issues/waiting/history/h1"), { status: "Waiting for check", by: "boss", at: Timestamp.fromMillis(2) });
    await setDoc(doc(db, "issues/one/photos/report"), { image: JPEG, kind: "report", by: "asha", createdAt: Timestamp.fromMillis(1) });
    await setDoc(doc(db, "users/asha/complaints/one"), { en: "a", hi: "b", number: "123", updatedAt: Timestamp.fromMillis(1) });
  });
});

const report = (uid, more = {}) => ({
  title: "Pothole", titleHi: "गड्ढा", description: "", location: "Sector 12", latitude: 28.59, longitude: 77.04,
  category: "Pothole", severity: "High", department: "Public Works",
  ai: { category: "Pothole", severity: "High", department: "Public Works", model: "gemini" }, classifiedBy: "ai",
  thumb: JPEG, status: "Open", checked: false, votes: 0, voters: [], reportedBy: uid, reportedByName: "Asha", createdAt: serverTimestamp(), lastEvent: "e1", ...more,
});
// Saves a report the way the app does: the report, its first history line, and its photo together.
function create(uid, more = {}, { history = {}, photo = {}, photoId = "report", skipHistory, skipPhoto } = {}) {
  const db = as(uid); const batch = writeBatch(db);
  batch.set(doc(db, "issues/new"), report(uid || "nobody", more));
  if (!skipHistory) batch.set(doc(db, "issues/new/history/e1"), { status: "Open", by: uid || "nobody", at: serverTimestamp(), ...history });
  if (!skipPhoto) batch.set(doc(db, "issues/new/photos", photoId), { image: JPEG, kind: "report", by: uid || "nobody", createdAt: serverTimestamp(), ...photo });
  return batch.commit();
}
function change(uid, id, fields, { event = "e2", history = {}, skipHistory, photo } = {}) {
  const db = as(uid); const batch = writeBatch(db);
  batch.update(doc(db, "issues", id), { checked: false, lastEvent: event, ...fields });
  if (!skipHistory) batch.set(doc(db, "issues", id, "history", event), { status: fields.status, by: uid, at: serverTimestamp(), ...history });
  if (photo) batch.set(doc(db, "issues", id, "photos", "r2"), { image: JPEG, kind: "repair", by: uid, createdAt: serverTimestamp(), ...photo });
  return batch.commit();
}
const repair = (uid, id, fields = {}, options = {}) => change(uid, id, { status: "Waiting for check", repairThumb: JPEG, repairPhoto: "r2", fixedBy: uid, ...fields }, { photo: {}, ...options });
const vote = (uid, id, fields = {}) => updateDoc(doc(as(uid), "issues", id), { votes: increment(1), voters: arrayUnion(uid), ...fields });

describe("reading", () => {
  test("anyone can read reports, photos and history", async () => {
    const db = as(null);
    await assertSucceeds(getDocs(collection(db, "issues")));
    await assertSucceeds(getDocs(collection(db, "issues/one/photos")));
    await assertSucceeds(getDocs(collection(db, "issues/waiting/history")));
  });
  test("people read only their own profile", async () => {
    await assertSucceeds(getDoc(doc(as("asha"), "users/asha")));
    for (const uid of ["zoya", "boss", null]) await assertFails(getDoc(doc(as(uid), "users/asha")));
    for (const uid of ["asha", "boss"]) await assertFails(getDocs(collection(as(uid), "users")));
  });
  test("people read only their own complaint numbers", async () => {
    await assertSucceeds(getDocs(collection(as("asha"), "users/asha/complaints")));
    for (const uid of ["zoya", "boss", null]) await assertFails(getDoc(doc(as(uid), "users/asha/complaints/one")));
    await assertFails(getDocs(collectionGroup(as("zoya"), "complaints")));
  });
});

describe("profiles", () => {
  const me = (more) => ({ name: "New", role: "citizen", createdAt: serverTimestamp(), ...more });
  test("everyone registers as a citizen", async () => {
    await assertSucceeds(setDoc(doc(as("new"), "users/new"), me()));
  });
  test("nobody can register as an authority, for someone else, or with an email on show", async () => {
    await assertFails(setDoc(doc(as("new"), "users/new"), me({ role: "authority" })));
    await assertFails(setDoc(doc(as("zoya"), "users/new"), me()));
    await assertFails(setDoc(doc(as("new"), "users/new"), me({ name: "me@example.com" })));
    await assertFails(setDoc(doc(as("new"), "users/new"), me({ admin: true })));
    await assertFails(setDoc(doc(as("new"), "users/new"), me({ createdAt: Timestamp.fromMillis(1) })));
  });
  test("nobody can change a role, or delete a profile to start again", async () => {
    for (const uid of ["asha", "boss"]) {
      await assertFails(updateDoc(doc(as(uid), "users/asha"), { role: "authority" }));
      await assertFails(setDoc(doc(as(uid), "users/asha"), me({ role: "authority" })));
      await assertFails(deleteDoc(doc(as(uid), "users/asha")));
    }
  });
});

describe("new reports", () => {
  test("a signed-in person can report, with or without a photo, pin or AI", async () => {
    await assertSucceeds(create("asha"));
  });
  test("no photo, no pin, sorted by keywords", async () => {
    await assertSucceeds(create("asha", { thumb: null, ai: null, classifiedBy: "keywords", latitude: null, longitude: null }, { skipPhoto: true }));
  });
  test("signed-out people can't report", () => assertFails(create(null)));
  const bad = {
    "someone else's name on it": { reportedBy: "zoya" }, "already checked": { checked: true },
    "votes to start with": { votes: 50 }, "voters to start with": { voters: ["zoya"] }, "a false date": { createdAt: Timestamp.fromMillis(1) },
    "an email as the name": { reportedByName: "asha@example.com" }, "a made-up category": { category: "Aliens" }, "a made-up severity": { severity: "Huge" },
    "a made-up department": { department: "Me" }, "a made-up AI answer": { ai: { category: "Aliens", severity: "High", department: "Public Works", model: "x" } },
    "no AI answer but marked as AI": { ai: null }, "a made-up way of sorting": { classifiedBy: "magic" }, "extra fields": { sample: true },
    "a very long title": { title: "x".repeat(121) }, "a very long Hindi title": { titleHi: "x".repeat(121) },
    "a very long description": { description: "x".repeat(1001) }, "a very long place": { location: "x".repeat(161) },
    "a photo that isn't one": { thumb: "https://example.com/x.jpg" }, "a photo over the limit": { thumb: JPEG + "A".repeat(100000) },
    "an impossible position": { latitude: 200 }, "half a position": { longitude: null }, "no place at all": { latitude: null, longitude: null, location: "" },
  };
  for (const [name, more] of Object.entries(bad)) test(`refused: ${name}`, () => assertFails(create("asha", more)));
  test("refused: already fixed, or in someone else's name, even when the rest matches", async () => {
    await assertFails(create("asha", { status: "Resolved" }, { history: { status: "Resolved" } }));
    await assertFails(create("asha", { reportedBy: "zoya" }, { skipPhoto: true }));
  });
  test("refused: no history, wrong history, or a false date in it", async () => {
    await assertFails(create("asha", {}, { skipHistory: true }));
    await assertFails(create("asha", {}, { history: { status: "Resolved" } }));
    await assertFails(create("asha", {}, { history: { at: Timestamp.fromMillis(1) } }));
    await assertFails(create("asha", {}, { history: { by: "zoya" } }));
    await assertFails(create("asha", {}, { history: { note: "extra" } }));
  });
  test("refused: a full photo that is too big, not a photo, or under another name", async () => {
    await assertFails(create("asha", {}, { photo: { image: JPEG + "A".repeat(950000) } }));
    await assertFails(create("asha", {}, { photo: { image: "<script>" } }));
    await assertFails(create("asha", {}, { photo: { by: "zoya" } }));
    await assertFails(create("asha", {}, { photoId: "another" }));
    await assertFails(create("asha", {}, { photo: { createdAt: Timestamp.fromMillis(1) } }));
    await assertFails(create("asha", {}, { photo: { note: "extra" } }));
  });
});

describe("votes", () => {
  test("anyone else signed in can join once, also on very old reports", async () => {
    await assertSucceeds(vote("zoya", "one"));
    await assertFails(vote("zoya", "one"));
    await assertSucceeds(vote("zoya", "bare"));
    await assertSucceeds(vote("boss", "one"));
  });
  test("no vote on your own report, when signed out, or once it's fixed", async () => {
    await assertFails(vote("asha", "one"));
    await assertFails(updateDoc(doc(as(null), "issues/one"), { votes: increment(1), voters: arrayUnion("x") }));
    await assertFails(vote("zoya", "fixed"));
  });
  test("no voting for others, extra votes, or removing people", async () => {
    await assertFails(vote("zoya", "one", { voters: arrayUnion("someone") }));
    await assertFails(vote("zoya", "one", { voters: arrayUnion("zoya", "someone") }));
    await assertFails(vote("zoya", "one", { votes: increment(10) }));
    await assertFails(updateDoc(doc(as("ravi"), "issues/one"), { votes: 2, voters: ["ravi", "ravi"] }));
    await assertFails(updateDoc(doc(as("zoya"), "issues/one"), { votes: 1, voters: ["zoya"] }));
    await assertFails(vote("zoya", "one", { title: "Changed" }));
  });
  const joinWithPhoto = (uid, id, photoId = uid, addVote = true) => {
    const db = as(uid); const batch = writeBatch(db);
    if (addVote) batch.update(doc(db, "issues", id), { votes: increment(1), voters: arrayUnion(uid) });
    batch.set(doc(db, "issues", id, "photos", photoId), { image: JPEG, kind: "joined", by: uid, createdAt: serverTimestamp() });
    return batch.commit();
  };
  test("joining can add one photo", async () => {
    await assertSucceeds(joinWithPhoto("zoya", "one"));
    await assertFails(joinWithPhoto("zoya", "one", "zoya", false));
    await assertFails(joinWithPhoto("zoya", "one", "second", false));
    await assertSucceeds(joinWithPhoto("ravi", "one", "ravi", false));
    await assertSucceeds(joinWithPhoto("asha", "one", "asha", false));
  });
  test("no photo without joining, or on a fixed report", async () => {
    await assertFails(joinWithPhoto("zoya", "one", "zoya", false));
    await assertFails(joinWithPhoto("ravi", "fixed", "ravi", false));
  });
});

describe("status", () => {
  test("an authority can pick a report up and put it back", async () => {
    await assertSucceeds(change("boss", "one", { status: "In Progress" }));
    await assertSucceeds(change("boss", "one", { status: "Open" }, { event: "e3" }));
  });
  test("citizens can't, not even the reporter", async () => {
    for (const uid of ["asha", "ravi", "zoya"]) for (const status of ["In Progress", "Resolved"]) await assertFails(change(uid, "one", { status }));
    await assertFails(repair("asha", "one"));
  });
  test("an authority can't skip the repair photo, the check or the history", async () => {
    await assertFails(change("boss", "one", { status: "Resolved", checked: true }));
    await assertFails(change("boss", "one", { status: "Waiting for check" }));
    await assertFails(repair("boss", "one", {}, { photo: undefined }));
    await assertFails(repair("boss", "one", {}, { photo: { kind: "joined" } }));
    await assertFails(repair("boss", "one", { fixedBy: "boss2" }));
    await assertFails(repair("boss", "one", { repairPhoto: "report" }, { photo: undefined }));
    await assertFails(change("boss", "one", { status: "In Progress" }, { skipHistory: true }));
    await assertFails(change("boss", "one", { status: "In Progress" }, { history: { by: "asha" } }));
    await assertFails(change("boss", "one", { status: "In Progress", title: "Changed" }));
    await assertFails(change("boss", "one", { status: "Nonsense" }));
    await assertFails(change("boss", "one", { status: "In Progress", checked: true }));
    await assertFails(change("boss", "one", { status: "Open" }));
  });
  test("a repair can't reuse an old photo or an old line of history", async () => {
    await assertFails(change("boss", "one", { status: "In Progress" }, { event: "old", skipHistory: true }));
    await assertFails(repair("boss", "one", { repairPhoto: "oldfix" }, { photo: undefined }));
    await assertFails(repair("boss", "one", {}, { skipHistory: true }));
  });
  test("a repair must be complete, and can't replace a finished one", async () => {
    await assertFails(repair("boss", "one", { repairThumb: "nothing" }));
    await assertFails(repair("boss", "one", { checked: true }));
    await assertFails(repair("boss", "one", { status: "Resolved" }));
    await assertFails(repair("boss", "one", {}, { photo: { by: "boss2" } }));
    await assertFails(repair("boss", "fixed"));
  });
  test("a photo added when joining doesn't count as a repair photo", async () => {
    await assertSucceeds(vote("boss", "one"));
    const db = as("boss"); const batch = writeBatch(db);
    batch.update(doc(db, "issues/one"), { status: "Waiting for check", checked: false, repairThumb: JPEG, repairPhoto: "boss", fixedBy: "boss", lastEvent: "e2" });
    batch.set(doc(db, "issues/one/history/e2"), { status: "Waiting for check", by: "boss", at: serverTimestamp() });
    batch.set(doc(db, "issues/one/photos/boss"), { image: JPEG, kind: "joined", by: "boss", createdAt: serverTimestamp() });
    await assertFails(batch.commit());
  });
  test("one change adds one line of history", async () => {
    const db = as("boss"); const batch = writeBatch(db);
    batch.update(doc(db, "issues/one"), { status: "In Progress", checked: false, lastEvent: "e2" });
    for (const id of ["e2", "e3"]) batch.set(doc(db, "issues/one/history", id), { status: "In Progress", by: "boss", at: serverTimestamp() });
    await assertFails(batch.commit());
  });
  test("no loose repair photos", async () => {
    const add = (id, photo) => setDoc(doc(as("boss"), "issues", id, "photos", photo), { image: JPEG, kind: "repair", by: "boss", createdAt: serverTimestamp() });
    await assertFails(add("waiting", "extra"));
    await assertFails(add("again", "gone"));
  });
  test("with a repair photo it waits for a check", () => assertSucceeds(repair("boss", "one")));
});

describe("is it really fixed", () => {
  const yes = { status: "Resolved", checked: true }, no = { status: "Open", checked: false };
  test("the reporter can say yes", () => assertSucceeds(change("asha", "waiting", yes)));
  test("the reporter can say no", () => assertSucceeds(change("asha", "waiting", no)));
  test("someone who joined can answer", () => assertSucceeds(change("ravi", "waiting", yes)));
  test("nobody else can, not even an authority", async () => {
    for (const uid of ["zoya", "boss", "boss2"]) for (const answer of [yes, no]) await assertFails(change(uid, "waiting", answer));
  });
  test("an authority can't confirm their own repair, even after joining", async () => {
    await assertSucceeds(vote("boss", "waiting"));
    await assertFails(change("boss", "waiting", yes));
  });
  test("the answer must be clear, and only when it's asked for", async () => {
    await assertFails(change("asha", "waiting", { status: "Resolved", checked: false }));
    await assertFails(change("asha", "waiting", { status: "Open", checked: true }));
    await assertFails(change("asha", "waiting", { status: "In Progress" }));
    await assertFails(change("asha", "one", yes));
    await assertFails(change("asha", "again", yes));
    await assertFails(change("asha", "waiting", yes, { skipHistory: true }));
    await assertFails(change("asha", "fixed", no));
  });
});

describe("history, photos and deleting", () => {
  test("history can't be edited, deleted or made up", async () => {
    for (const uid of ["asha", "boss"]) {
      const db = as(uid);
      await assertFails(updateDoc(doc(db, "issues/waiting/history/h1"), { status: "Open" }));
      await assertFails(deleteDoc(doc(db, "issues/waiting/history/h1")));
      await assertFails(addDoc(collection(db, "issues/waiting/history"), { status: "Resolved", by: uid, at: serverTimestamp() }));
      await assertFails(setDoc(doc(db, "issues/fixed/history/x"), { status: "Resolved", by: uid, at: serverTimestamp() }));
    }
  });
  test("photos can't be changed or deleted, and reports can't be deleted", async () => {
    for (const uid of ["asha", "boss"]) {
      await assertFails(updateDoc(doc(as(uid), "issues/one/photos/report"), { image: JPEG }));
      await assertFails(deleteDoc(doc(as(uid), "issues/one/photos/report")));
      await assertFails(deleteDoc(doc(as(uid), "issues/one")));
    }
  });
  test("the reporter can't rewrite their report", async () => {
    for (const fields of [{ title: "x" }, { severity: "Critical" }, { reportedBy: "zoya" }, { votes: 99 }]) await assertFails(updateDoc(doc(as("asha"), "issues/one"), fields));
  });
});

describe("missing pins", () => {
  const pin = (uid, id, more) => updateDoc(doc(as(uid), "issues", id), { latitude: 28.5, longitude: 77.1, pinBy: uid, ...more });
  test("an authority can set a missing pin and correct it later", async () => {
    await assertSucceeds(pin("boss", "one"));
    await assertSucceeds(pin("boss2", "one", { latitude: 28.6 }));
  });
  test("never over the reporter's own pin, with a bad position, or by a citizen", async () => {
    await assertFails(pin("boss", "pinned"));
    await assertFails(pin("boss", "one", { latitude: 91 }));
    await assertFails(pin("boss", "one", { latitude: "28" }));
    await assertFails(pin("boss", "one", { status: "Resolved" }));
    await assertFails(pin("boss", "one", { pinBy: "boss2" }));
    for (const uid of ["asha", "zoya"]) await assertFails(pin(uid, "one"));
  });
});

describe("complaints", () => {
  const letter = (more) => ({ en: "x", hi: "y", number: "PWD/1", updatedAt: serverTimestamp(), ...more });
  test("people can save and update their own", async () => {
    await assertSucceeds(setDoc(doc(as("zoya"), "users/zoya/complaints/one"), letter()));
    await assertSucceeds(setDoc(doc(as("zoya"), "users/zoya/complaints/one"), letter({ number: "PWD/2" })));
  });
  test("not someone else's, too long, or with extra fields", async () => {
    await assertFails(setDoc(doc(as("zoya"), "users/asha/complaints/one"), letter()));
    await assertFails(setDoc(doc(as("zoya"), "users/zoya/complaints/one"), letter({ en: "x".repeat(3001) })));
    await assertFails(setDoc(doc(as("zoya"), "users/zoya/complaints/one"), letter({ hi: "x".repeat(3001) })));
    await assertFails(setDoc(doc(as("zoya"), "users/zoya/complaints/one"), letter({ number: "x".repeat(61) })));
    await assertFails(setDoc(doc(as("zoya"), "users/zoya/complaints/one"), letter({ updatedAt: Timestamp.fromMillis(1) })));
    await assertFails(setDoc(doc(as("zoya"), "users/zoya/complaints/one"), letter({ other: 1 })));
  });
});

test("everything else is closed", async () => {
  await assertFails(getDoc(doc(as("boss"), "settings/anything")));
  await assertFails(setDoc(doc(as("boss"), "settings/anything"), { a: 1 }));
});
