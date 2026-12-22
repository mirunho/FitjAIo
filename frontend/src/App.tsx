import { useState } from "react";
import GroupSessions from "./pages/GroupSessions";
import PersonalTraining from "./pages/PersonalTraining";
import WomenRegistration from "./pages/WomenRegistration";
import Leads from "./pages/Leads";
import SiteSettingsPage from "./pages/SiteSettingsPage";
import Coach from "./pages/Coach";
import AuthGate from "./pages/AuthGate";
import "@fontsource-variable/manrope";
import "./App.css";

type Tab = "group" | "personal" | "registration" | "leads" | "site" | "coach";

export default function App() {
  return <AuthGate>{(admin, logout) => <Panel name={admin.name} onLogout={logout} />}</AuthGate>;
}

function Panel({ name, onLogout }: { name: string; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("group");

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="logo-wrap">
            <h1 className="logo">FitDomek</h1>
            <span className="logo-sub">panel studia</span>
          </div>
          <nav className="nav">
            <button
              className={`nav-btn${tab === "group" ? " active" : ""}`}
              onClick={() => setTab("group")}
            >
              Zajecia grupowe
            </button>
            <button
              className={`nav-btn${tab === "personal" ? " active" : ""}`}
              onClick={() => setTab("personal")}
            >
              Treningi personalne
            </button>
            <button
              className={`nav-btn${tab === "registration" ? " active" : ""}`}
              onClick={() => setTab("registration")}
            >
              Zapisy
            </button>
            <button
              className={`nav-btn${tab === "coach" ? " active" : ""}`}
              onClick={() => setTab("coach")}
            >
              Plany online
            </button>
            <button
              className={`nav-btn${tab === "leads" ? " active" : ""}`}
              onClick={() => setTab("leads")}
            >
              Zgłoszenia
            </button>
            <button
              className={`nav-btn${tab === "site" ? " active" : ""}`}
              onClick={() => setTab("site")}
            >
              Strona
            </button>
          </nav>
          <div className="header-user">
            <span>{name}</span>
            <button className="btn-ghost" onClick={onLogout}>Wyloguj</button>
          </div>
        </div>
      </header>
      <main className="main">
        {tab === "group" && <GroupSessions />}
        {tab === "personal" && <PersonalTraining />}
        {tab === "registration" && <WomenRegistration />}
        {tab === "leads" && <Leads />}
        {tab === "site" && <SiteSettingsPage />}
        {tab === "coach" && <Coach />}
      </main>
    </div>
  );
}
