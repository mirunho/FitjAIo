import { useState, type FormEvent } from "react";
import { api, errorMessage, type DayData, type Me } from "./api";
import { human, nowHM, shift, today } from "./dates";
import { Sheet } from "./ui";
import { ChevronLeft, ChevronRight, Plus, Salad, Undo2, X } from "lucide-react";

const QUICK_ML = [150, 250, 330, 500];

export default function Food({
  me, date, setDate, day, reload,
}: {
  me: Me; date: string; setDate: (d: string) => void; day: DayData | null; reload: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [splash, setSplash] = useState(0);

  const water = day?.water.reduce((a, w) => a + w.ml, 0) ?? 0;
  const goal = me.targets.water_ml || 2000;
  const pct = Math.min(1, water / goal);
  const meals = day?.meals ?? [];
  const kcal = meals.reduce((a, m) => a + m.kcal, 0);
  const macros = {
    protein: meals.reduce((a, m) => a + m.protein, 0),
    carbs: meals.reduce((a, m) => a + m.carbs, 0),
    fat: meals.reduce((a, m) => a + m.fat, 0),
  };

  const addWater = async (ml: number) => {
    setBusy(true);
    try {
      await api.addWater(date, ml);
      setSplash((s) => s + 1);
      navigator.vibrate?.(20);
      reload();
    } finally {
      setBusy(false);
    }
  };

  const undoWater = async () => {
    const last = day?.water[day.water.length - 1];
    if (!last) return;
    await api.removeWater(last.id);
    reload();
  };

  return (
    <section className="ca-screen">
      <div className="ca-date-nav">
        <button className="ca-icon-btn" onClick={() => setDate(shift(date, -1))} aria-label="Poprzedni dzień"><ChevronLeft size={20} aria-hidden="true" /></button>
        <h1 className="ca-h1">{human(date)}</h1>
        <button className="ca-icon-btn" onClick={() => setDate(shift(date, 1))} disabled={date >= today()} aria-label="Następny dzień"><ChevronRight size={20} aria-hidden="true" /></button>
      </div>

      <div className="ca-card ca-water">
        <div className="ca-water-text">
          <h2 className="ca-h2">Woda</h2>
          <b className="ca-big">{(water / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 2 })}<small> / {(goal / 1000).toLocaleString("pl-PL")} l</small></b>
          <p className={`ca-sub${pct >= 1 ? " ca-ok" : ""}`}>{pct >= 1 ? "Cel na dziś osiągnięty" : `Zostało ${Math.max(0, goal - water)} ml`}</p>
          <div className="ca-water-btns">
            {QUICK_ML.map((ml) => (
              <button key={ml} className="ca-btn ca-btn-water" disabled={busy} onClick={() => addWater(ml)}>+{ml} ml</button>
            ))}
          </div>
          {day?.water.length ? <button className="ca-link" onClick={undoWater}><Undo2 size={15} aria-hidden="true" /> Cofnij ostatnie</button> : null}
        </div>
        <Bottle pct={pct} splash={splash} />
      </div>

      <div className="ca-card">
        <div className="ca-row-between">
          <div>
            <h2 className="ca-h2">Kalorie</h2>
            <b className="ca-big">{kcal}<small>{me.targets.kcal ? ` / ${me.targets.kcal} kcal` : " kcal"}</small></b>
          </div>
          <button className="ca-btn ca-btn-primary ca-btn-sm" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" /> Posiłek</button>
        </div>
        {me.targets.kcal > 0 && (
          <div className="ca-progress ca-progress-kcal"><i style={{ width: `${Math.min(100, (kcal / me.targets.kcal) * 100)}%` }} /></div>
        )}
        <div className="ca-macros">
          <Macro label="Białko" value={macros.protein} goal={me.targets.protein} color="var(--ca-accent)" />
          <Macro label="Węglowodany" value={macros.carbs} color="#c98a3b" />
          <Macro label="Tłuszcze" value={macros.fat} color="#7b8a5c" />
        </div>
      </div>

      <h2 className="ca-h2">Posiłki</h2>
      {meals.length === 0 ? (
        <div className="ca-card ca-empty">
          <Salad size={28} aria-hidden="true" />
          <p>Nic jeszcze nie wpisane. Wystarczy nazwa posiłku, kalorie są opcjonalne.</p>
          <button className="ca-btn ca-btn-quiet ca-btn-sm" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" /> Dodaj posiłek</button>
        </div>
      ) : (
        <ul className="ca-meals">
          {meals.map((m) => (
            <li key={m.id} className="ca-card ca-meal">
              <span className="ca-meal-time">{m.time || "—"}</span>
              <div className="ca-meal-main">
                <b>{m.name}</b>
                <span>{m.kcal ? `${m.kcal} kcal` : ""}{m.protein ? ` · B ${fmt(m.protein)}` : ""}{m.carbs ? ` · W ${fmt(m.carbs)}` : ""}{m.fat ? ` · T ${fmt(m.fat)}` : ""}</span>
              </div>
              <button className="ca-icon-btn ca-del" onClick={async () => { await api.removeMeal(m.id); reload(); }} aria-label={`Usuń ${m.name}`}><X size={18} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title="Dodaj posiłek">
        <MealForm date={date} onSaved={() => { setAdding(false); reload(); }} />
      </Sheet>
    </section>
  );
}

const fmt = (n: number) => `${Math.round(n)} g`;

function Macro({ label, value, goal, color }: { label: string; value: number; goal?: number; color: string }) {
  const pct = goal ? Math.min(100, (value / goal) * 100) : 0;
  return (
    <div className="ca-macro">
      <div className="ca-row-between"><span>{label}</span><b>{Math.round(value)}{goal ? ` / ${goal}` : ""} g</b></div>
      {goal ? <div className="ca-progress ca-progress-thin"><i style={{ width: `${pct}%`, background: color }} /></div> : null}
    </div>
  );
}

function Bottle({ pct, splash }: { pct: number; splash: number }) {
  const level = 200 - pct * 170; // y of water surface in a 0..200 viewBox
  return (
    <div className="ca-bottle" aria-hidden="true">
      <svg viewBox="0 0 100 210" key={splash} className="ca-bottle-svg">
        <defs>
          <clipPath id="bottleClip">
            <path d="M38 6 h24 v18 c0 6 18 14 18 34 v130 c0 10 -8 16 -16 16 h-28 c-8 0 -16 -6 -16 -16 v-130 c0 -20 18 -28 18 -34 z" />
          </clipPath>
          <linearGradient id="waterG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6a9fd0" />
            <stop offset="1" stopColor="#2f6fa8" />
          </linearGradient>
        </defs>
        <g clipPath="url(#bottleClip)">
          <rect x="0" y="0" width="100" height="210" fill="#f1f5f9" />
          <g className="ca-wave" style={{ transform: `translateY(${level}px)` }}>
            <path d="M-100 8 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 v220 h-250 z" fill="url(#waterG)" opacity="0.95" />
            <path className="ca-wave2" d="M-100 12 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 v220 h-250 z" fill="#a9c8e4" opacity="0.5" />
          </g>
        </g>
        <path d="M38 6 h24 v18 c0 6 18 14 18 34 v130 c0 10 -8 16 -16 16 h-28 c-8 0 -16 -6 -16 -16 v-130 c0 -20 18 -28 18 -34 z" fill="none" stroke="#b7c6d4" strokeWidth="2" />
        <rect x="35" y="0" width="30" height="8" rx="3" fill="#b7c6d4" />
      </svg>
      <span className="ca-bottle-pct">{Math.round(pct * 100)}%</span>
    </div>
  );
}

const PRESETS = [
  { name: "Owsianka z owocami", kcal: 420, protein: 15, carbs: 65, fat: 10 },
  { name: "Jajecznica z 3 jaj + pieczywo", kcal: 450, protein: 25, carbs: 30, fat: 24 },
  { name: "Skyr / jogurt proteinowy", kcal: 150, protein: 20, carbs: 10, fat: 2 },
  { name: "Kurczak + ryż + warzywa", kcal: 600, protein: 45, carbs: 70, fat: 12 },
  { name: "Sałatka z tuńczykiem", kcal: 380, protein: 30, carbs: 15, fat: 20 },
  { name: "Shake białkowy", kcal: 130, protein: 25, carbs: 3, fat: 2 },
];

function MealForm({ date, onSaved }: { date: string; onSaved: () => void }) {
  const [f, setF] = useState({ name: "", time: nowHM(), kcal: "", protein: "", carbs: "", fat: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const n = (v: string) => Number(v.replace(",", ".")) || 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return setError("Wpisz, co zjadłaś.");
    setSaving(true);
    setError("");
    try {
      await api.addMeal({ date, name: f.name, time: f.time, kcal: Math.round(n(f.kcal)), protein: n(f.protein), carbs: n(f.carbs), fat: n(f.fat) });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="ca-form">
      <div className="ca-presets">
        {PRESETS.map((p) => (
          <button type="button" key={p.name} className="ca-chip ca-chip-btn"
            onClick={() => setF((x) => ({ ...x, name: p.name, kcal: String(p.kcal), protein: String(p.protein), carbs: String(p.carbs), fat: String(p.fat) }))}>
            {p.name}
          </button>
        ))}
      </div>
      <div className="ca-grid-2">
        <label className="ca-field ca-span-2"><span>Co zjadłaś?</span><input className="ca-input" value={f.name} onChange={set("name")} placeholder="np. owsianka z bananem" autoFocus /></label>
        <label className="ca-field"><span>Godzina</span><input className="ca-input" type="time" value={f.time} onChange={set("time")} /></label>
        <label className="ca-field"><span>kcal</span><input className="ca-input" inputMode="numeric" value={f.kcal} onChange={set("kcal")} placeholder="0" /></label>
        <label className="ca-field"><span>Białko (g)</span><input className="ca-input" inputMode="decimal" value={f.protein} onChange={set("protein")} placeholder="0" /></label>
        <label className="ca-field"><span>Węgle (g)</span><input className="ca-input" inputMode="decimal" value={f.carbs} onChange={set("carbs")} placeholder="0" /></label>
        <label className="ca-field"><span>Tłuszcze (g)</span><input className="ca-input" inputMode="decimal" value={f.fat} onChange={set("fat")} placeholder="0" /></label>
      </div>
      {error && <p className="ca-error">{error}</p>}
      <button className="ca-btn ca-btn-primary ca-btn-block" disabled={saving}>{saving ? "Zapisuję…" : "Dodaj posiłek"}</button>
    </form>
  );
}
