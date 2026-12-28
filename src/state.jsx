/* eslint-disable react/only-export-components */
import { createContext, use, useEffect, useMemo, useState } from "react";
import * as data from "./data";

const App = createContext(null);

// Who is logged in, and every report, shared by all pages.
export function AppProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined until Firebase has answered
  const [role, setRole] = useState(null);
  const [reports, setReports] = useState(null);
  const [trouble, setTrouble] = useState(null); // "offline" or "load"
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stopRole = () => {};
    const slow = setTimeout(() => setUser((u) => (u === undefined ? null : u)), 10000);
    const stop = data.watchAccount((u) => {
      clearTimeout(slow);
      stopRole();
      setRole(null);
      setUser(u);
      stopRole = u ? data.watchRole(u, setRole) : () => {};
    });
    return () => { clearTimeout(slow); stopRole(); stop(); };
  }, []);

  useEffect(() => {
    const slow = setTimeout(() => setTrouble(navigator.onLine ? "load" : "offline"), 12000);
    const stop = data.watchReports((list) => {
      clearTimeout(slow);
      setTrouble(null);
      setReports(list);
    }, () => { clearTimeout(slow); setTrouble("load"); });
    return () => { clearTimeout(slow); stop(); };
  }, [attempt]);

  useEffect(() => {
    const off = () => setTrouble("offline");
    const on = () => { setTrouble(null); setAttempt((n) => n + 1); };
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => { window.removeEventListener("offline", off); window.removeEventListener("online", on); };
  }, []);

  const value = useMemo(() => ({
    user, authority: role === "authority", roleKnown: user === null || role !== null,
    reports, trouble, retry: () => { setTrouble(null); setAttempt((n) => n + 1); }, logOut: data.logOut,
  }), [user, role, reports, trouble]);
  return <App value={value}>{children}</App>;
}

export const useApp = () => use(App);

// Turns any error into one of our plain messages.
export function messageFor(err) {
  const code = String(err?.code || "").replace("firestore/", "");
  if (err instanceof data.SlowError) return "error.slow";
  if (!navigator.onLine || code === "unavailable" || code === "auth/network-request-failed") return "error.connection";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/user-disabled"].includes(code)) return "error.wrongLogin";
  if (code === "auth/email-already-in-use") return "error.emailUsed";
  if (code === "auth/invalid-email") return "error.badEmail";
  if (code === "auth/weak-password" || code === "auth/password-does-not-meet-requirements") return "error.weakPassword";
  if (code === "auth/too-many-requests" || code === "resource-exhausted") return "error.tooMany";
  if (code === "permission-denied" || code === "unauthenticated") return "error.denied";
  console.error(err);
  return "error.unknown";
}

// Runs a save, keeping track of "busy" and any error message.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (work) => {
    if (busy) return undefined;
    setBusy(true);
    setError(null);
    try {
      return await work();
    } catch (err) {
      setError(messageFor(err));
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}
