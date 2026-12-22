import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { adminHeaders, setAdminToken } from "../admin";
import { FEELINGS } from "../clientapp/workout";
import BodyMap from "../clientapp/BodyMap";
import { MUSCLE_LABELS, type Muscle, type PlanDay, type PlanExercise, type Stats } from "../clientapp/api";
import "../clientapp/clientapp.css";
import "./coach.css";

interface LibExercise { name: string; category: string; primary: Muscle[]; secondary: Muscle[] }
interface ClientListItem { id: number; name: string; has_access: number; last_workout: string | null; plan_days: number }
interface ClientDetail {
  id: number; name: string; goals: string; access_token: string | null;
  water_goal_ml: number; kcal_goal: number; protein_goal: number;
}

const http = axios.create();
http.interceptors.request.use((cfg) => {
  for (const [k, v] of Object.entries(adminHeaders())) cfg.headers.set(k, v);
  return cfg;
});

const ALL_MUSCLES = Object.keys(MUSCLE_LABELS) as Muscle[];
const emptyExercise = (): PlanExercise => ({ name: "", primary: [], secondary: [], sets: 3, reps: "10", weight: "", rest_sec: 60, notes: "" });

export default function Coach() {
  const [clients, setClients] = useState<ClientListItem[]>([]);
  const [lib, setLib] = useState<LibExercise[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [needToken, setNeedToken] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [triedToken, setTriedToken] = useState(false);

  const showError = (err: unknown) => {
    if (axios.isAxiosError(err)) {
      if (err.response?.status === 401) { setNeedToken(true); return; }
      const msg = (err.response?.data as { error?: string } | undefined)?.error;
      setError(msg || (err.response ? `Błąd serwera (${err.response.status}).` : "Brak połączenia z serwerem."));
    } else {
      setError("Coś poszło nie tak.");
    }
  };

  const loadClients = useCallback(() => {
    http.get<ClientListItem[]>("/api/coach/clients")
      .then((r) => { setClients(r.data); setNeedToken(false); setError(""); })
      .catch(showError);
  }, []);

  useEffect(() => {
    loadClients();
    http.get<{ exercises: LibExercise[] }>("/api/exercises").then((r) => setLib(r.data.exercises)).catch(() => {});
  }, [loadClients]);

  const addClient = async () => {
    if (!newName.trim()) return;
    try {
      const r = await http.post<{ id: number }>("/clients/", { name: newName.trim() });
      setNewName("");
      loadClients();
      setSelected(r.data.id);
    } catch (err) {
      showError(err);
    }
  };

  const [demoBusy, setDemoBusy] = useState(false);
  const addDemo = async () => {
    setDemoBusy(true);
    try {
      const r = await http.post<{ id: number }>("/api/coach/demo", {});
      loadClients();
      setSelected(r.data.id);
    } catch (err) {
      showError(err);
    } finally {
      setDemoBusy(false);
    }
  };

  if (needToken) {
    return (
      <div className="page">
        <div className="page-header"><h2>Plany online</h2></div>
        <form className="card" style={{ maxWidth: 380 }} onSubmit={(e) => { e.preventDefault(); setAdminToken(tokenInput); setTriedToken(true); loadClients(); }}>
          {triedToken && <p className="co-error">Nieprawidłowe hasło — wpisz wartość ADMIN_TOKEN z Railway.</p>}
          <div className="form-row"><label>Hasło panelu (ADMIN_TOKEN)</label><input type="password" value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} autoFocus /></div>
          <button className="btn-primary">Zaloguj</button>
        </form>
      </div>
    );
  }

  return (
    <div className="page co">
      <div className="page-header"><h2>Plany online</h2></div>
      {error && <p className="co-error" role="alert">{error}</p>}
      <div className="co-layout">
        <aside className="co-side">
          <ul className="co-clients">
            {clients.map((c) => (
              <li key={c.id}>
                <button className={selected === c.id ? "is-on" : ""} onClick={() => setSelected(c.id)}>
                  <span className="co-avatar">{c.name.slice(0, 1).toUpperCase()}</span>
                  <span className="co-client-text">
                    <b>{c.name}</b>
                    <small>{c.plan_days ? `${c.plan_days} dni planu` : "brak planu"}{c.last_workout ? ` · ost. ${c.last_workout.slice(5).split("-").reverse().join(".")}` : ""}</small>
                  </span>
                  {c.has_access ? <span className="co-dot" title="Ma aktywny link" /> : null}
                </button>
              </li>
            ))}
          </ul>
          <div className="co-add">
            <input placeholder="Nowa klientka — imię i nazwisko" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addClient()} />
            <button className="btn-primary" onClick={addClient} disabled={!newName.trim()}>Dodaj</button>
          </div>
          <button className="co-demo" onClick={addDemo} disabled={demoBusy} title="Przykładowa klientka z planem i historią z 2 tygodni">
            {demoBusy ? "Ładuję…" : "Pokaż klientkę demo"}
          </button>
        </aside>
        <section className="co-main">
          {selected ? (
            <ClientEditor key={selected} id={selected} lib={lib} onChanged={loadClients} />
          ) : (
            <p className="empty">Wybierz klientkę z listy albo dodaj nową.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function ClientEditor({ id, lib, onChanged }: { id: number; lib: LibExercise[]; onChanged: () => void }) {
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [plan, setPlan] = useState<PlanDay[]>([]);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [picker, setPicker] = useState<number | null>(null);
  const [open, setOpen] = useState<Set<PlanExercise>>(new Set());
  const toggleOpen = (e: PlanExercise) => setOpen((o) => { const n = new Set(o); if (n.has(e)) n.delete(e); else n.add(e); return n; });

  useEffect(() => {
    http.get<{ client: ClientDetail; plan: PlanDay[] }>(`/api/coach/clients/${id}`).then((r) => {
      setClient(r.data.client);
      setPlan(r.data.plan);
    });
    http.get<Stats>(`/api/coach/clients/${id}/stats?days=14`).then((r) => setStats(r.data)).catch(() => {});
  }, [id]);

  const edit = (fn: (p: PlanDay[]) => PlanDay[]) => { setPlan(fn); setDirty(true); setMsg(null); };
  const editDay = (di: number, patch: Partial<PlanDay>) => edit((p) => p.map((d, i) => (i === di ? { ...d, ...patch } : d)));
  const editEx = (di: number, ei: number, patch: Partial<PlanExercise>) =>
    edit((p) => p.map((d, i) => (i !== di ? d : {
      ...d,
      exercises: d.exercises.map((e, j) => {
        if (j !== ei) return e;
        const next = { ...e, ...patch };
        setOpen((o) => { if (!o.has(e)) return o; const n = new Set(o); n.delete(e); n.add(next); return n; });
        return next;
      }),
    })));
  const moveEx = (di: number, ei: number, dir: -1 | 1) =>
    edit((p) => p.map((d, i) => {
      if (i !== di) return d;
      const ex = [...d.exercises];
      const t = ei + dir;
      if (t < 0 || t >= ex.length) return d;
      [ex[ei], ex[t]] = [ex[t], ex[ei]];
      return { ...d, exercises: ex };
    }));

  const savePlan = async () => {
    try {
      const r = await http.put<{ plan: PlanDay[] }>(`/api/coach/clients/${id}/plan`, { days: plan });
      setPlan(r.data.plan);
      setDirty(false);
      setMsg({ ok: true, text: "Plan zapisany — klientka widzi go od razu w aplikacji." });
      onChanged();
    } catch (err) {
      setMsg({ ok: false, text: (axios.isAxiosError(err) && err.response?.data?.error) || "Nie udało się zapisać." });
    }
  };

  if (!client) return <p className="empty">Ładowanie…</p>;

  return (
    <div className="co-editor">
      <div className="co-head">
        <div>
          <h3>{client.name}</h3>
          {client.goals && <p className="co-muted">Cel: {client.goals}</p>}
        </div>
      </div>

      <div className="co-grid">
        <AccessCard client={client} setClient={setClient} onChanged={onChanged} />
        <GoalsCard client={client} setClient={setClient} />
      </div>

      <div className="card co-card">
        <div className="co-row-between">
          <h4>Plan treningowy</h4>
          <div className="co-actions">
            <button className="btn-ghost" onClick={() => edit((p) => [...p, { name: `Dzień ${String.fromCharCode(65 + p.length)}`, focus: "", exercises: [] }])}>+ Dzień</button>
            <button className="btn-primary" disabled={!dirty} onClick={savePlan}>{dirty ? "Zapisz plan" : "Zapisano"}</button>
          </div>
        </div>
        {msg && <p className={msg.ok ? "co-ok" : "co-err"}>{msg.text}</p>}
        {plan.length === 0 && <p className="empty">Brak dni treningowych. Kliknij „+ Dzień”.</p>}

        {plan.map((d, di) => (
          <div key={di} className="co-day">
            <div className="co-day-head">
              <span className="co-day-letter">{String.fromCharCode(65 + di)}</span>
              <input className="co-day-name" value={d.name} onChange={(e) => editDay(di, { name: e.target.value })} placeholder="Nazwa dnia, np. Pośladki i nogi" />
              <input className="co-day-focus" value={d.focus} onChange={(e) => editDay(di, { focus: e.target.value })} placeholder="Opis (opcjonalnie)" />
              <button className="btn-icon" title="Usuń dzień" onClick={() => confirm(`Usunąć „${d.name}”?`) && edit((p) => p.filter((_, i) => i !== di))}>🗑</button>
            </div>

            {d.exercises.map((e, ei) => (
              <div key={ei} className={`co-ex${open.has(e) ? " is-open" : ""}`}>
                <div className="co-ex-order">
                  <button onClick={() => moveEx(di, ei, -1)} disabled={ei === 0} aria-label="W górę">▲</button>
                  <button onClick={() => moveEx(di, ei, 1)} disabled={ei === d.exercises.length - 1} aria-label="W dół">▼</button>
                </div>
                {open.has(e) ? (
                  <div className="co-ex-body">
                    <div className="co-ex-fields">
                      <input className="co-ex-name" value={e.name} onChange={(ev) => editEx(di, ei, { name: ev.target.value })} placeholder="Nazwa ćwiczenia" autoFocus={!e.name} />
                      <label>Serie<input type="number" min={1} max={12} value={e.sets} onChange={(ev) => editEx(di, ei, { sets: Number(ev.target.value) })} /></label>
                      <label>Powt.<input value={e.reps} onChange={(ev) => editEx(di, ei, { reps: ev.target.value })} placeholder="10" /></label>
                      <label>Ciężar<input value={e.weight} onChange={(ev) => editEx(di, ei, { weight: ev.target.value })} placeholder="np. 20 kg" /></label>
                      <label>Przerwa s<input type="number" min={0} max={600} step={15} value={e.rest_sec} onChange={(ev) => editEx(di, ei, { rest_sec: Number(ev.target.value) })} /></label>
                    </div>
                    <p className="co-hint">Mięśnie — kliknij: <span className="co-key is-primary">główny</span> → <span className="co-key is-secondary">pomocniczy</span> → wyłączony</p>
                    <MusclePicker ex={e} onChange={(patch) => editEx(di, ei, patch)} />
                    <input className="co-ex-notes" value={e.notes} onChange={(ev) => editEx(di, ei, { notes: ev.target.value })} placeholder="Wskazówka techniczna dla klientki (opcjonalnie)" />
                    <button className="btn-ghost co-ex-done" onClick={() => toggleOpen(e)}>Zwiń ▲</button>
                  </div>
                ) : (
                  <button className="co-ex-summary" onClick={() => toggleOpen(e)} title="Kliknij, aby edytować">
                    <b>{e.name || <em>Bez nazwy</em>}</b>
                    <span className="co-ex-meta">{e.sets} × {e.reps || "—"}{e.weight ? ` · ${e.weight}` : ""}{e.rest_sec ? ` · ${e.rest_sec}s` : ""}{e.notes ? " · z notatką" : ""}</span>
                    <span className="co-ex-tags">
                      {e.primary.map((m) => <i key={m} className="is-primary">{MUSCLE_LABELS[m]}</i>)}
                      {e.secondary.map((m) => <i key={m} className="is-secondary">{MUSCLE_LABELS[m]}</i>)}
                      {e.primary.length + e.secondary.length === 0 && <i className="co-warn">brak mięśni</i>}
                    </span>
                    <span className="co-ex-edit">Edytuj</span>
                  </button>
                )}
                <button className="btn-icon" title="Usuń ćwiczenie" onClick={() => edit((p) => p.map((x, i) => (i !== di ? x : { ...x, exercises: x.exercises.filter((_, j) => j !== ei) })))}>✕</button>
              </div>
            ))}

            <div className="co-day-foot">
              <button className="btn-secondary" onClick={() => setPicker(di)}>+ Ćwiczenie z biblioteki</button>
              <button className="btn-ghost" onClick={() => {
                const ex = emptyExercise();
                setOpen((o) => new Set(o).add(ex));
                edit((p) => p.map((x, i) => (i !== di ? x : { ...x, exercises: [...x.exercises, ex] })));
              }}>+ Własne ćwiczenie</button>
            </div>
          </div>
        ))}
      </div>

      <Activity stats={stats} />

      {picker !== null && (
        <LibraryPicker
          lib={lib}
          onClose={() => setPicker(null)}
          onPick={(x) => {
            edit((p) => p.map((d, i) => (i !== picker ? d : {
              ...d,
              exercises: [...d.exercises, { ...emptyExercise(), name: x.name, primary: x.primary, secondary: x.secondary }],
            })));
          }}
        />
      )}
    </div>
  );
}

function MusclePicker({ ex, onChange }: { ex: PlanExercise; onChange: (p: Partial<PlanExercise>) => void }) {
  // Click cycles: off → primary → secondary → off
  const cycle = (m: Muscle) => {
    if (ex.primary.includes(m)) onChange({ primary: ex.primary.filter((x) => x !== m), secondary: [...ex.secondary, m] });
    else if (ex.secondary.includes(m)) onChange({ secondary: ex.secondary.filter((x) => x !== m) });
    else onChange({ primary: [...ex.primary, m] });
  };
  return (
    <div className="co-muscles" title="Kliknij: główny → pomocniczy → wyłączony">
      {ALL_MUSCLES.map((m) => (
        <button key={m} type="button" onClick={() => cycle(m)}
          className={ex.primary.includes(m) ? "is-primary" : ex.secondary.includes(m) ? "is-secondary" : ""}>
          {MUSCLE_LABELS[m]}
        </button>
      ))}
    </div>
  );
}

function LibraryPicker({ lib, onPick, onClose }: { lib: LibExercise[]; onPick: (e: LibExercise) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  const groups = useMemo(() => {
    const f = lib.filter((e) => e.name.toLowerCase().includes(q.toLowerCase()));
    const out: Record<string, LibExercise[]> = {};
    for (const e of f) (out[e.category] ??= []).push(e);
    return out;
  }, [lib, q]);
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide co-lib" onClick={(e) => e.stopPropagation()}>
        <div className="co-row-between"><h3>Biblioteka ćwiczeń</h3><button className="btn-ghost" onClick={onClose}>Gotowe</button></div>
        <input className="co-search" placeholder="Szukaj…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <div className="co-lib-list">
          {Object.entries(groups).map(([cat, items]) => (
            <div key={cat}>
              <h5>{cat}</h5>
              {items.map((e) => (
                <button key={e.name} className="co-lib-item" onClick={() => { onPick(e); setAdded((a) => [...a, e.name]); }}>
                  <span>{e.name}{added.includes(e.name) && <em> ✓ dodane</em>}</span>
                  <small>{e.primary.map((m) => MUSCLE_LABELS[m]).join(", ")}</small>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AccessCard({ client, setClient, onChanged }: { client: ClientDetail; setClient: (c: ClientDetail) => void; onChanged: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = client.access_token ? `${window.location.origin}/app?k=${client.access_token}` : "";
  const generate = async () => {
    if (client.access_token && !confirm("Wygenerować nowy link? Stary przestanie działać.")) return;
    const r = await http.post<{ token: string }>(`/api/coach/clients/${client.id}/access`, {});
    setClient({ ...client, access_token: r.data.token });
    onChanged();
  };
  const revoke = async () => {
    if (!confirm("Wyłączyć dostęp do aplikacji?")) return;
    await http.delete(`/api/coach/clients/${client.id}/access`);
    setClient({ ...client, access_token: null });
    onChanged();
  };
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="card co-card">
      <h4>Dostęp do aplikacji</h4>
      {client.access_token ? (
        <>
          <p className="co-muted">Wyślij klientce ten link (SMS / WhatsApp). Otwiera jej aplikację bez hasła.</p>
          <div className="co-link"><code>{link}</code></div>
          <div className="co-actions">
            <button className="btn-primary" onClick={copy}>{copied ? "Skopiowano ✓" : "Kopiuj link"}</button>
            <a className="btn-ghost" href={link} target="_blank" rel="noopener noreferrer">Podgląd ↗</a>
            <button className="btn-ghost" onClick={generate}>Nowy link</button>
            <button className="btn-sm danger" onClick={revoke}>Wyłącz</button>
          </div>
        </>
      ) : (
        <>
          <p className="co-muted">Klientka nie ma jeszcze dostępu.</p>
          <button className="btn-primary" onClick={generate}>Utwórz link do aplikacji</button>
        </>
      )}
    </div>
  );
}

function GoalsCard({ client, setClient }: { client: ClientDetail; setClient: (c: ClientDetail) => void }) {
  const [f, setF] = useState({ water: String(client.water_goal_ml), kcal: String(client.kcal_goal || ""), protein: String(client.protein_goal || "") });
  const [saved, setSaved] = useState(false);
  const save = async () => {
    const r = await http.put<ClientDetail>(`/api/coach/clients/${client.id}/goals`, {
      water_goal_ml: Number(f.water) || 0, kcal_goal: Number(f.kcal) || 0, protein_goal: Number(f.protein) || 0,
    });
    setClient({ ...client, ...r.data });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };
  return (
    <div className="card co-card">
      <h4>Cele dzienne</h4>
      <div className="co-goals">
        <label>Woda (ml)<input type="number" step={250} value={f.water} onChange={(e) => setF({ ...f, water: e.target.value })} /></label>
        <label>Kalorie<input type="number" step={50} value={f.kcal} onChange={(e) => setF({ ...f, kcal: e.target.value })} placeholder="bez celu" /></label>
        <label>Białko (g)<input type="number" step={5} value={f.protein} onChange={(e) => setF({ ...f, protein: e.target.value })} placeholder="bez celu" /></label>
      </div>
      <button className="btn-primary" onClick={save}>{saved ? "Zapisano ✓" : "Zapisz cele"}</button>
    </div>
  );
}

function Activity({ stats }: { stats: Stats | null }) {
  if (!stats) return null;
  const days = Object.keys(stats.water).length || 1;
  const avgWater = Object.values(stats.water).reduce((a, b) => a + b, 0) / days;
  const kcalDays = Object.values(stats.nutrition);
  const avgKcal = kcalDays.length ? kcalDays.reduce((a, b) => a + b.kcal, 0) / kcalDays.length : 0;
  return (
    <div className="card co-card">
      <h4>Aktywność · ostatnie 14 dni</h4>
      <div className="co-activity">
        <div className="ca co-bm">
          <BodyMap scores={stats.muscles} size="md" />
        </div>
        <div className="co-activity-side">
          <div className="co-kpis">
            <div><b>{stats.workouts.length}</b><span>treningów</span></div>
            <div><b>{stats.streak}</b><span>dni z rzędu</span></div>
            <div><b>{(avgWater / 1000).toFixed(1)} l</b><span>śr. woda</span></div>
            <div><b>{Math.round(avgKcal) || "–"}</b><span>śr. kcal</span></div>
          </div>
          <ul className="co-history">
            {stats.workouts.slice(0, 8).map((w) => (
              <li key={w.id}>
                <span>{w.date.slice(5).split("-").reverse().join(".")}</span>
                <b>{w.day_name}</b>
                <small>{w.sets} serii · {Math.round(w.volume)} kg {w.feeling ? `· ${FEELINGS[w.feeling - 1]}` : ""}</small>
              </li>
            ))}
            {stats.workouts.length === 0 && <li className="co-muted">Brak treningów w tym okresie.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
