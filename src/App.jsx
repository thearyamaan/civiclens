import { Component } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppProvider, useApp } from "./state";
import { LanguageProvider, useWords } from "./i18n";
import { Heading, Loading, Notice, Page, ScrollToTop } from "./components/ui";
import Home from "./pages/Home";
import Report from "./pages/Report";
import Issue from "./pages/Issue";
import CheckFix from "./pages/CheckFix";
import Complaint from "./pages/Complaint";
import MyReports from "./pages/MyReports";
import Scoreboard from "./pages/Scoreboard";
import { Login, Register } from "./pages/Account";
import { Desk, MissingPins, Repair } from "./pages/Desk";

// Pages that need an account. After logging in, people come back to where they were.
function Private({ children }) {
  const { user } = useApp();
  const { pathname } = useLocation();
  if (user === undefined) return <Page><Loading /></Page>;
  return user ? children : <Navigate to="/login" replace state={{ next: pathname }} />;
}

function ForAuthority({ children }) {
  const { t } = useWords();
  const { authority, roleKnown } = useApp();
  if (!roleKnown) return <Page><Loading /></Page>;
  return authority ? children : <Page><Heading>{t("desk.title")}</Heading><div className="gap"><Notice>{t("desk.only")}</Notice></div></Page>;
}

function NotFound() {
  const { t } = useWords();
  return (
    <Page yellow>
      <Heading className="xl">{t("notFound.title")}</Heading>
      <p className="lead">{t("notFound.lead")}</p>
      <div className="gap"><Link className="btn" to="/">{t("notFound.home")}</Link></div>
    </Page>
  );
}

function Crash() {
  const { t } = useWords();
  return (
    <Page yellow>
      <Heading>{t("error.crash")}</Heading>
      <div className="gap"><button type="button" className="btn" onClick={() => window.location.reload()}>{t("error.reload")}</button></div>
    </Page>
  );
}

class Safe extends Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? <Crash /> : this.props.children; }
}

function Pages() {
  const { pathname } = useLocation();
  return (
    <Safe key={pathname}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/report" element={<Private><Report /></Private>} />
        <Route path="/issue/:id" element={<Issue />} />
        <Route path="/issue/:id/check" element={<Private><CheckFix /></Private>} />
        <Route path="/issue/:id/complaint" element={<Private><Complaint /></Private>} />
        <Route path="/issue/:id/repair" element={<Private><ForAuthority><Repair /></ForAuthority></Private>} />
        <Route path="/mine" element={<Private><MyReports /></Private>} />
        <Route path="/scoreboard" element={<Scoreboard />} />
        <Route path="/desk" element={<Private><ForAuthority><Desk /></ForAuthority></Private>} />
        <Route path="/desk/pins" element={<Private><ForAuthority><MissingPins /></ForAuthority></Private>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/map" element={<Navigate to="/" replace />} />
        <Route path="/leaderboard" element={<Navigate to="/scoreboard" replace />} />
        <Route path="/dashboard" element={<Navigate to="/desk" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Safe>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Pages />
        </BrowserRouter>
      </AppProvider>
    </LanguageProvider>
  );
}
