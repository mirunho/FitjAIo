import { useCallback, useEffect, useState } from "react";
import axios from "axios";

interface Lead {
  id: number;
  name: string;
  phone: string;
  email: string;
  service: "online" | "personal" | "group";
  goal: string;
  message: string;
  status: "new" | "contacted" | "client" | "rejected";
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  click_id: string;
  created_at: string;
}

const SERVICE: Record<Lead["service"], string> = {
  online: "Online",
  personal: "Personalny",
  group: "Grupowe",
};

const STATUS: Record<Lead["status"], string> = {
  new: "Nowe",
  contacted: "Skontaktowano",
  client: "Klientka",
  rejected: "Odrzucone",
};

const TOKEN_KEY = "fitdomek_admin_token";

function source(l: Lead): string {
  const parts = [l.utm_source, l.utm_medium, l.utm_campaign].filter(Boolean);
  if (parts.length) return parts.join(" / ");
  if (l.click_id) return l.click_id.split(":")[0];
  return "bezpośrednio";
}

export default function Leads() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [needToken, setNeedToken] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [filter, setFilter] = useState<Lead["status"] | "all">("all");

  const headers = () => {
    const t = localStorage.getItem(TOKEN_KEY);
    return t ? { "x-admin-token": t } : {};
  };

  const load = useCallback(() => {
    axios
      .get<Lead[]>("/api/leads", { headers: headers() })
      .then((res) => {
        setLeads(res.data);
        setNeedToken(false);
      })
      .catch((err) => {
        if (axios.isAxiosError(err) && err.response?.status === 401) setNeedToken(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id: number, status: Lead["status"]) => {
    await axios.patch(`/api/leads/${id}`, { status }, { headers: headers() });
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, status } : l)));
  };

  const remove = async (l: Lead) => {
    if (!confirm(`Usunąć zgłoszenie: ${l.name}?`)) return;
    await axios.delete(`/api/leads/${l.id}`, { headers: headers() });
    setLeads((ls) => ls.filter((x) => x.id !== l.id));
  };

  if (needToken) {
    return (
      <div className="page">
        <div className="page-header"><h2>Zgłoszenia</h2></div>
        <form
          className="card"
          style={{ maxWidth: 380 }}
          onSubmit={(e) => { e.preventDefault(); localStorage.setItem(TOKEN_KEY, tokenInput); load(); }}
        >
          <div className="form-row">
            <label>Hasło panelu (ADMIN_TOKEN)</label>
            <input type="password" value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} autoFocus />
          </div>
          <button className="btn-primary">Zaloguj</button>
        </form>
      </div>
    );
  }

  const shown = filter === "all" ? leads : leads.filter((l) => l.status === filter);
  const newCount = leads.filter((l) => l.status === "new").length;

  return (
    <div className="page">
      <div className="page-header">
        <h2>Zgłoszenia z landing page {newCount > 0 && <span className="tag">{newCount} nowe</span>}</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="btn-ghost">
            <option value="all">Wszystkie</option>
            {(Object.keys(STATUS) as Lead["status"][]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
          </select>
          <button className="btn-ghost" onClick={() => { setLoading(true); load(); }}>Odśwież</button>
        </div>
      </div>

      {loading ? (
        <p className="empty">Ładowanie…</p>
      ) : shown.length === 0 ? (
        <p className="empty">Brak zgłoszeń.</p>
      ) : (
        <div className="cards">
          {shown.map((l) => (
            <div key={l.id} className="card">
              <div className="card-header">
                <span className="card-date">{l.name}</span>
                <span className="tag">{SERVICE[l.service]}</span>
              </div>
              <div className="card-exercises" style={{ lineHeight: 1.7 }}>
                {l.phone && <div><a style={{ color: "var(--accent2)" }} href={`tel:${l.phone.replace(/\s/g, "")}`}>{l.phone}</a></div>}
                {l.email && <div><a style={{ color: "var(--accent2)" }} href={`mailto:${l.email}`}>{l.email}</a></div>}
                {l.goal && <div>Cel: {l.goal}</div>}
                {l.message && <div style={{ whiteSpace: "pre-wrap" }}>{l.message}</div>}
              </div>
              <div className="card-notes">
                {new Date(l.created_at.replace(" ", "T") + "Z").toLocaleString("pl-PL")} · źródło: {source(l)}
              </div>
              <div className="card-actions">
                <select value={l.status} onChange={(e) => setStatus(l.id, e.target.value as Lead["status"])} className="btn-sm">
                  {(Object.keys(STATUS) as Lead["status"][]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
                </select>
                <button className="btn-sm danger" onClick={() => remove(l)}>Usuń</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
