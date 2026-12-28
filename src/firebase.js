import { initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectAuthEmulator, getAuth } from "firebase/auth";

// "npm run dev:test" uses the Firebase emulators and a made-up project name,
// so tests can never touch the live database.
const TESTING = Boolean(import.meta.env.VITE_USE_EMULATORS);

const firebaseConfig = {
  apiKey: "AIzaSyB9_qJQTgBTW94Dk-6IR94frfgyUMnskKw",
  authDomain: "civiclens-66030.firebaseapp.com",
  projectId: TESTING ? "demo-civiclens" : "civiclens-66030",
  storageBucket: "civiclens-66030.firebasestorage.app",
  messagingSenderId: "46132369645",
  appId: "1:46132369645:web:50b6ea508e8101a19094e4",
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

if (TESTING) {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}
