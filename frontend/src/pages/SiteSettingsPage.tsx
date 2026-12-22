import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import { adminHeaders, setAdminToken, type SiteSettings } from "../admin";

const EMPTY: SiteSettings = {
  prices: { plan: "", online: "", personal: "", group: "" },
  email: "",
  instagram: "",
  facebook: "",
  hours: "",
};

const PRICE_FIELDS: { key: keyof SiteSettings["prices"]; label: string; hint: string }[] = [
  { key: "plan", label: "Plan online z aplikacją", hint: "np. 99 zł" },
  { key: "online", label: "Prowadzenie online, pakiet 3 miesiące", hint: "np. 990 zł za 3 miesiące" },
  { key: "personal", label: "Trening personalny", hint: "np. 150 zł / trening · pakiet 8 × 1100 zł" },
  { key: "group", label: "Zajęcia grupowe", hint: "np. 45 zł / wejście · karnet 8 wejść 300 zł" },
];

export default function SiteSettingsPage() {
  const [form, setForm] = useState<SiteSettings>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [needToken, setNeedToken] = useState(false);
  const [tokenInput, setTokenInput] = useState("");

  useEffect(() => {
    axios
      .get<SiteSettings>("/api/site")
      .then((res) => setForm(res.data))
      .catch(() => setMsg({ ok: false, text: "Nie udało się wczytać ustawień." }))
      .finally(() => setLoading(false));
  }, []);

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await axios.put<SiteSettings>("/api/site", form, { headers: adminHeaders() });
      setForm(res.data);
      setNeedToken(false);
      setMsg({ ok: true, text: "Zapisano — zmiany są już widoczne na stronie." });
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setNeedToken(true);
      } else {
        const text = axios.isAxiosError(err) ? err.response?.data?.error : null;
        setMsg({ ok: false, text: text || "Nie udało się zapisać." });
      }
    } finally {
      setSaving(false);
    }
  };

  const setPrice = (key: keyof SiteSettings["prices"], value: string) =>
    setForm((f) => ({ ...f, prices: { ...f.prices, [key]: value } }));
  const setField = (key: Exclude<keyof SiteSettings, "prices">, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  if (loading) return <p className="empty">Ładowanie…</p>;

  return (
    <div className="page">
      <div className="page-header">
        <h2>Treści na stronie</h2>
        <a className="btn-ghost" href="/" target="_blank" rel="noopener noreferrer">Podgląd strony ↗</a>
      </div>

      <form onSubmit={save} style={{ maxWidth: 640 }}>
        <div className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 6 }}>Ceny</h3>
          <p className="empty" style={{ paddingTop: 0 }}>
            Puste pole = na stronie wyświetli się „Cena po krótkiej konsultacji”.
          </p>
          {PRICE_FIELDS.map((p) => (
            <div className="form-row" key={p.key}>
              <label>{p.label}</label>
              <input
                value={form.prices[p.key]}
                placeholder={p.hint}
                maxLength={60}
                onChange={(e) => setPrice(p.key, e.target.value)}
              />
            </div>
          ))}
        </div>

        <div className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 12 }}>Kontakt i social media</h3>
          <div className="form-row">
            <label>E-mail</label>
            <input type="email" value={form.email} placeholder="kontakt@…" onChange={(e) => setField("email", e.target.value)} />
          </div>
          <div className="form-row">
            <label>Godziny otwarcia</label>
            <input value={form.hours} placeholder="np. pn–pt 8:00–21:00, sob 9:00–13:00" maxLength={200} onChange={(e) => setField("hours", e.target.value)} />
          </div>
          <div className="form-row">
            <label>Instagram (pełny link)</label>
            <input value={form.instagram} placeholder="https://instagram.com/…" onChange={(e) => setField("instagram", e.target.value)} />
          </div>
          <div className="form-row">
            <label>Facebook (pełny link)</label>
            <input value={form.facebook} placeholder="https://facebook.com/…" onChange={(e) => setField("facebook", e.target.value)} />
          </div>
        </div>

        {needToken && (
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="form-row">
              <label>Hasło panelu (ADMIN_TOKEN)</label>
              <input type="password" value={tokenInput} autoFocus onChange={(e) => setTokenInput(e.target.value)} />
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => { setAdminToken(tokenInput); save(); }}
            >
              Zaloguj i zapisz
            </button>
          </div>
        )}

        {msg && (
          <p role="status" style={{ marginBottom: 12, color: msg.ok ? "var(--green)" : "var(--danger)" }}>{msg.text}</p>
        )}

        <button className="btn-primary" disabled={saving}>{saving ? "Zapisuję…" : "Zapisz zmiany"}</button>
      </form>
    </div>
  );
}
