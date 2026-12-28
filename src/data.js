// Every read and write to Firebase goes through this file.
import {
  arrayUnion, collection, doc, getDoc, getDocs, increment, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp,
} from "firebase/firestore";
import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile,
} from "firebase/auth";
import { auth, db } from "./firebase";
import { publicName, toReport } from "./report";

const issues = collection(db, "issues");
const issueRef = (id) => doc(db, "issues", id);
const photosOf = (id) => collection(db, "issues", id, "photos");
const historyOf = (id) => collection(db, "issues", id, "history");

export class SlowError extends Error {}

function within(seconds, promise) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new SlowError("too slow")), seconds * 1000); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

// Transactions go straight to the server. If there is no connection they fail,
// instead of being queued and quietly sent later.
const save = (work) => within(25, runTransaction(db, work, { maxAttempts: 3 }));

// ---- Accounts ----

export const watchAccount = (tell) => onAuthStateChanged(auth, tell);

// Everyone starts as a citizen. Authorities are set by hand in the Firebase console.
export function watchRole(user, tell) {
  const ref = doc(db, "users", user.uid);
  return onSnapshot(ref, (snap) => {
    tell(snap.data()?.role === "authority" ? "authority" : "citizen");
    if (!snap.exists() && !snap.metadata.fromCache) {
      save(async (tx) => {
        if (!(await tx.get(ref)).exists()) {
          tx.set(ref, { name: publicName(user.displayName).slice(0, 80), role: "citizen", createdAt: serverTimestamp() });
        }
      }).catch(() => { /* tried again the next time they log in */ });
    }
  }, () => tell("citizen"));
}

export async function register(name, email, password) {
  const { user } = await within(25, createUserWithEmailAndPassword(auth, email, password));
  await updateProfile(user, { displayName: name.trim().slice(0, 80) }).catch(() => {});
}

export const logIn = (email, password) => within(25, signInWithEmailAndPassword(auth, email, password));
export const logOut = () => signOut(auth);

// Firebase answers these only when it knows the email, so showing them would reveal who has an account.
const GIVES_AWAY = ["auth/user-not-found", "auth/user-disabled", "auth/too-many-requests"];

export async function sendReset(email, lang) {
  auth.languageCode = lang; // Firebase writes the email in this language if it can.
  try {
    await within(25, sendPasswordResetEmail(auth, email));
  } catch (err) {
    if (!GIVES_AWAY.includes(err.code)) throw err;
  }
}

// ---- Reading ----

export const watchReports = (tell, fail) => onSnapshot(issues, { includeMetadataChanges: true }, (snap) => {
  // An empty answer from the local cache only means we are offline.
  if (snap.empty && snap.metadata.fromCache) return;
  tell(snap.docs.map((d) => toReport(d.id, d.data({ serverTimestamps: "estimate" }))));
}, fail);

export async function getPhotos(id) {
  const snap = await within(20, getDocs(query(photosOf(id), orderBy("createdAt"), limit(12))));
  return snap.docs.map((d) => ({ id: d.id, kind: d.data().kind, image: d.data().image, at: d.data().createdAt?.toDate?.() || null }))
    .filter((p) => typeof p.image === "string" && p.image.startsWith("data:image/"));
}

export const watchHistory = (id, tell) => onSnapshot(query(historyOf(id), orderBy("at")), (snap) => {
  tell(snap.docs.map((d) => ({ id: d.id, status: d.data().status, at: d.data({ serverTimestamps: "estimate" }).at?.toDate?.() || null })));
}, () => tell([]));

// ---- Writing ----

const photoDoc = (image, kind, user) => ({ image, kind, by: user.uid, createdAt: serverTimestamp() });

// Each status change is saved together with its line in the history. The rules insist on both.
function addHistory(tx, id, status, user) {
  const ref = doc(historyOf(id));
  tx.set(ref, { status, by: user.uid, at: serverTimestamp() });
  return ref.id;
}

export async function createReport(user, r) {
  const ref = doc(issues);
  await save(async (tx) => {
    const lastEvent = addHistory(tx, ref.id, "Open", user);
    if (r.photo) tx.set(doc(photosOf(ref.id), "report"), photoDoc(r.photo.full, "report", user));
    tx.set(ref, {
      title: r.title.slice(0, 120),
      titleHi: r.titleHi.slice(0, 120),
      description: r.description.slice(0, 1000),
      location: r.place.slice(0, 160),
      latitude: r.pin?.lat ?? null,
      longitude: r.pin?.lng ?? null,
      category: r.category,
      severity: r.severity,
      department: r.department,
      ai: r.ai,
      classifiedBy: r.classifiedBy,
      thumb: r.photo?.thumb ?? null,
      status: "Open",
      checked: false,
      votes: 0,
      voters: [],
      reportedBy: user.uid,
      reportedByName: (publicName(user.displayName) || "Citizen").slice(0, 80),
      createdAt: serverTimestamp(),
      lastEvent,
    });
  });
  return ref.id;
}

// "I've seen this too", with or without a photo. One vote and one photo each, and no vote on your own report.
export async function joinReport(user, id, photo) {
  await save(async (tx) => {
    const now = (await tx.get(issueRef(id))).data();
    if (!now) throw new Error("not-found");
    const mine = photo && doc(photosOf(id), user.uid);
    const already = mine && (await tx.get(mine)).exists();
    if (now.reportedBy !== user.uid && !(now.voters || []).includes(user.uid)) {
      tx.update(issueRef(id), { votes: increment(1), voters: arrayUnion(user.uid) });
    }
    if (mine && !already) tx.set(mine, photoDoc(photo.full, "joined", user));
  });
}

export const setStatus = (user, id, status) => save(async (tx) => {
  tx.update(issueRef(id), { status, checked: false, lastEvent: addHistory(tx, id, status, user) });
});

// An authority can only mark something fixed with a photo of the repair.
export const sendRepair = (user, id, photo) => save(async (tx) => {
  const ref = doc(photosOf(id));
  tx.set(ref, photoDoc(photo.full, "repair", user));
  tx.update(issueRef(id), {
    status: "Waiting for check", checked: false, repairThumb: photo.thumb, repairPhoto: ref.id, fixedBy: user.uid,
    lastEvent: addHistory(tx, id, "Waiting for check", user),
  });
});

// "Yes, it's fixed" or "No, it's still broken".
export const answerFix = (user, id, fixed) => save(async (tx) => {
  const status = fixed ? "Resolved" : "Open";
  tx.update(issueRef(id), { status, checked: fixed, lastEvent: addHistory(tx, id, status, user) });
});

export const setPin = (user, id, { lat, lng }) => save(async (tx) => {
  tx.update(issueRef(id), { latitude: lat, longitude: lng, pinBy: user.uid });
});

// ---- Complaints: only the person who saved one can read it ----

const complaintRef = (user, id) => doc(db, "users", user.uid, "complaints", id);

export const getComplaint = async (user, id) => (await within(15, getDoc(complaintRef(user, id)))).data() || null;
export const saveComplaint = (user, id, { en, hi, number }) => save(async (tx) => {
  tx.set(complaintRef(user, id), { en, hi, number: number.trim().slice(0, 60), updatedAt: serverTimestamp() });
});
