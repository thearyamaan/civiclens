import { useRef, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { logIn, register, sendReset } from "../data";
import { useWords } from "../i18n";
import { useAction, useApp } from "../state";
import { Back, Heading, Loading, Notice, Page } from "../components/ui";

function Account({ isNew }) {
  const { t, lang } = useWords();
  const { user } = useApp();
  const { state } = useLocation();
  const { busy, error, run } = useAction();
  const reset = useAction();
  const [resetSent, setResetSent] = useState(false);
  const emailBox = useRef(null);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const next = state?.next || "/";
  if (user === undefined) return <Page yellow><Loading /></Page>;
  if (user && !busy) return <Navigate to={next} replace />;

  const field = (name) => ({ className: "input", required: true, value: form[name], onChange: (e) => { setForm({ ...form, [name]: e.target.value }); setResetSent(false); } });
  const submit = (e) => {
    e.preventDefault();
    run(() => (isNew ? register(form.name, form.email.trim(), form.password) : logIn(form.email.trim(), form.password)));
  };
  const forgot = async () => {
    setResetSent(false);
    if (!emailBox.current.reportValidity()) return;
    if (await reset.run(async () => { await sendReset(form.email.trim(), lang); return true; })) setResetSent(true);
  };
  const problem = error || reset.error;
  return (
    <Page yellow wide back={<Back to="/">{t("nav.map")}</Back>}>
      <div className="split">
        <div>
          <Heading className="xl" style={{ marginTop: 8 }}>{t(isNew ? "account.registerTitle" : "account.loginTitle")}</Heading>
          <p className="lead" style={{ color: "var(--ink)" }}>{t("account.why")}</p>
        </div>
        <form className="stack gap-narrow" onSubmit={submit}>
          {isNew && <label className="field">{t("account.name")}<input type="text" autoComplete="name" maxLength={80} {...field("name")} /><span className="note">{t("account.nameNote")}</span></label>}
          <label className="field">{t("account.email")}<input ref={emailBox} type="email" autoComplete="email" {...field("email")} /></label>
          <label className="field">{t("account.password")}<input type="password" minLength={isNew ? 6 : undefined} autoComplete={isNew ? "new-password" : "current-password"} {...field("password")} />{isNew && <span className="note">{t("account.passwordNote")}</span>}</label>
          {!isNew && <button type="button" className="text-btn" style={{ alignSelf: "flex-start" }} disabled={busy || reset.busy} onClick={forgot}>{t("account.forgot")}</button>}
          {resetSent && <Notice>{t("account.resetSent")}</Notice>}
          {/* The usual "too slow" message is about sending reports, so it doesn't fit here. */}
          {problem && <Notice role="alert">{t(problem === "error.slow" ? "error.unknown" : problem)}</Notice>}
          <button type="submit" className="btn" disabled={busy || reset.busy}>{t(isNew ? (busy ? "account.registering" : "account.register") : busy ? "account.loggingIn" : "account.login")}</button>
          <Link className="text-btn" style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center" }} to={isNew ? "/login" : "/register"} state={state}>{t(isNew ? "account.toLogin" : "account.toRegister")}</Link>
        </form>
      </div>
    </Page>
  );
}

export const Login = () => <Account key="login" />;
export const Register = () => <Account key="register" isNew />;
