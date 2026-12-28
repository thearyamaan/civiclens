import { initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectAuthEmulator, getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyB9_qJQTgBTW94Dk-6IR94frfgyUMnskKw",
  authDomain: "civiclens-66030.firebaseapp.com",
  projectId: "civiclens-66030",
  storageBucket: "civiclens-66030.firebasestorage.app",
  messagingSenderId: "46132369645",
  appId: "1:46132369645:web:50b6ea508e8101a19094e4",
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// "npm run dev:test" uses the Firebase emulators, so tests never touch the live database.
if (import.meta.env.VITE_USE_EMULATORS) {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}
