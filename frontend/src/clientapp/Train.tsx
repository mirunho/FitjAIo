import { useEffect, useMemo, useRef, useState } from "react";
import { api, errorMessage, MUSCLE_LABELS, type LoggedSet, type Me, type Muscle, type PlanDay } from "./api";
import { fmtDuration, today } from "./dates";
import BodyMap from "./BodyMap";
import { bestSide, dayMuscles, findRecords, formatSets, topMuscles } from "./muscles";
import { buildActive, loadActive, storeActive, type Active, type SetState } from "./workout";
import { Confetti } from "./ui";

export default function Train({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const [active, setActive] = useState<Active | null>(() => {
    const saved = loadActive();
    return saved && me.plan[saved.dayIndex] ? saved : null;
  });
  const [summary, setSummary] = useState<{ day: PlanDay; sets: LoggedSet[]; duration: number; records: Rec[] } | null>(null);
  const [preview, setPreview] = useState<number | null>(null);

  useEffect(() => storeActive(active), [active]);

  const start = async (dayIndex: number) => {
    setActive(await buildActive(me.plan[dayIndex], dayIndex));
    setPreview(null);
    window.scrollTo({ top: 0 });
  };

  if (summary) {
    return <Summary {...summary} onClose={() => setSummary(null)} />;
  }

  if (active) {
    return (
      <ActiveWorkout
        day={me.plan[active.dayIndex]}
        active={active}
        setActive={setActive}
        onCancel={() => setActive(null)}
        onFinished={(sets, duration, records) => {
          const day = me.plan[active.dayIndex];
          setActive(null);
          setSummary({ day, sets, duration, records });
          onSaved();
        }}
      />
    );
  }

  if (!me.plan.length) {
    return (
      <section className="ca-screen">
        <h1 className="ca-h1">Trening</h1>
        <div className="ca-card ca-empty">
          <div className="ca-empty-icon">🗓️</div>
          <p>Trenerka jeszcze rozpisuje Twój plan. Zajrzyj tu wkrótce!</p>
        </div>
      </section>
    );
  }

  return (
    <section className="ca-screen">
      <h1 className="ca-h1">Twój plan</h1>
      <p className="ca-sub">{me.plan.length} {me.plan.length === 1 ? "dzień" : "dni"} treningowe · wybierz i zaczynamy</p>
      <div className="ca-days">
        {me.plan.map((d, i) => (
          <article key={i} className={`ca-card ca-day${preview === i ? " is-open" : ""}`}>
            <button className="ca-day-head" onClick={() => setPreview(preview === i ? null : i)} aria-expanded={preview === i}>
              <div className="ca-day-mini"><BodyMap scores={dayMuscles(d)} size="sm" sides={bestSide(dayMuscles(d))} interactive={false} /></div>
              <div className="ca-day-text">
                <span className="ca-day-tag">Dzień {String.fromCharCode(65 + i)}</span>
                <h2>{d.name}</h2>
                <p>{d.focus || `${d.exercises.length} ćwiczeń`}</p>
                <div className="ca-chips">
                  {topMuscles(dayMuscles(d), 3).map((m) => <span key={m} className="ca-chip">{MUSCLE_LABELS[m]}</span>)}
                </div>
              </div>
              <span className="ca-chev" aria-hidden="true">›</span>
            </button>
            {preview === i && (
              <div className="ca-day-body">
                <ol className="ca-ex-preview">
                  {d.exercises.map((e, j) => (
                    <li key={j}>
                      <span>{e.name}</span>
                      <b>{e.sets} × {e.reps || "—"}{e.weight ? ` · ${e.weight}` : ""}</b>
                    </li>
                  ))}
                </ol>
                <button className="ca-btn ca-btn-glow ca-btn-block" onClick={() => start(i)}>Zaczynam trening 🔥</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function ActiveWorkout({
  day, active, setActive, onCancel, onFinished,
}: {
  day: PlanDay;
  active: Active;
  setActive: (fn: (a: Active | null) => Active | null) => void;
  onCancel: () => void;
  onFinished: (sets: LoggedSet[], duration: number, records: Rec[]) => void;
}) {
  const now = useNow();
  const [rest, setRest] = useState<{ until: number; total: number; label: string } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [feeling, setFeeling] = useState(0);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const elapsed = Math.max(0, Math.floor((now - active.startedAt) / 1000));
  const total = active.sets.flat().length;
  const done = active.sets.flat().filter((s) => s.done).length;

  const update = (ei: number, si: number, patch: Partial<SetState>) =>
    setActive((a) => a && { ...a, sets: a.sets.map((row, i) => (i !== ei ? row : row.map((s, j) => (j !== si ? s : { ...s, ...patch })))) });

  const toggle = (ei: number, si: number) => {
    const s = active.sets[ei][si];
    update(ei, si, { done: !s.done });
    if (!s.done) {
      navigator.vibrate?.(30);
      const ex = day.exercises[ei];
      const isLastOfAll = done + 1 === total;
      if (ex.rest_sec > 0 && !isLastOfAll) setRest({ until: Date.now() + ex.rest_sec * 1000, total: ex.rest_sec, label: ex.name });
    }
  };

  const loggedSets = (): LoggedSet[] =>
    day.exercises.flatMap((e, ei) =>
      active.sets[ei]
        .map((s, si) => ({ s, si }))
        .filter(({ s }) => s.done)
        .map(({ s, si }) => ({
          exercise_name: e.name,
          primary: e.primary,
          secondary: e.secondary,
          set_index: si,
          reps: Math.max(0, Math.round(Number(s.reps.replace(",", ".")) || 0)),
          weight: Math.max(0, Number(s.weight.replace(",", ".")) || 0),
        }))
    );

  const save = async () => {
    const sets = loggedSets();
    setSaving(true);
    setError("");
    try {
      const previous = await api.records().catch(() => ({}));
      await api.saveWorkout({ date: today(), day_name: day.name, duration_sec: elapsed, feeling, notes, sets });
      onFinished(sets, elapsed, findRecords(sets, previous));
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <section className="ca-screen ca-workout">
      <header className="ca-wo-head">
        <button className="ca-icon-btn" onClick={() => confirm("Przerwać trening? Postęp zostanie utracony.") && onCancel()} aria-label="Przerwij trening">✕</button>
        <div className="ca-wo-title">
          <span>{day.name}</span>
          <b className="ca-mono">{fmtDuration(elapsed)}</b>
        </div>
        <button className="ca-btn ca-btn-sm" disabled={done === 0} onClick={() => setFinishing(true)}>Koniec</button>
      </header>
      <div className="ca-progress"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <p className="ca-sub ca-center">{done} / {total} serii</p>

      {day.exercises.map((e, ei) => {
        const exDone = active.sets[ei].every((s) => s.done);
        return (
          <article key={ei} className={`ca-card ca-ex${exDone ? " is-done" : ""}`}>
            <div className="ca-ex-head">
              <div>
                <h3>{e.name}</h3>
                <p className="ca-ex-target">{e.sets} × {e.reps || "—"}{e.weight ? ` · ${e.weight}` : ""}{e.rest_sec ? ` · przerwa ${e.rest_sec}s` : ""}</p>
              </div>
              <div className="ca-ex-map"><BodyMap scores={Object.fromEntries([...e.secondary.map((m) => [m, 1]), ...e.primary.map((m) => [m, 3])])} size="sm" sides={bestSide(Object.fromEntries(e.primary.map((m) => [m, 1])))} interactive={false} /></div>
            </div>
            {e.notes && <p className="ca-ex-notes">💬 {e.notes}</p>}
            <div className="ca-sets">
              <div className="ca-set ca-set-head"><span>Seria</span><span>Powt.</span><span>kg</span><span /></div>
              {active.sets[ei].map((s, si) => (
                <div key={si} className={`ca-set${s.done ? " is-done" : ""}`}>
                  <span className="ca-set-n">{si + 1}</span>
                  <input inputMode="numeric" value={s.reps} onChange={(ev) => update(ei, si, { reps: ev.target.value })} aria-label={`${e.name}, seria ${si + 1}, powtórzenia`} />
                  <input inputMode="decimal" value={s.weight} onChange={(ev) => update(ei, si, { weight: ev.target.value })} aria-label={`${e.name}, seria ${si + 1}, ciężar`} />
                  <button className="ca-check" onClick={() => toggle(ei, si)} aria-pressed={s.done} aria-label={s.done ? "Odznacz serię" : "Zalicz serię"}>✓</button>
                </div>
              ))}
            </div>
          </article>
        );
      })}

      <button className="ca-btn ca-btn-glow ca-btn-block" disabled={done === 0} onClick={() => setFinishing(true)}>Zakończ trening</button>

      {rest && <RestTimer rest={rest} onDone={() => setRest(null)} onAdd={(s) => setRest((r) => r && { ...r, until: r.until + s * 1000, total: r.total + s })} />}

      {finishing && (
        <div className="ca-sheet-wrap" onClick={() => !saving && setFinishing(false)}>
          <div className="ca-sheet" role="dialog" aria-modal="true" aria-label="Podsumowanie treningu" onClick={(e) => e.stopPropagation()}>
            <div className="ca-sheet-grip" />
            <h3>Jak poszło?</h3>
            <div className="ca-feel">
              {["😮‍💨", "😐", "🙂", "💪", "🔥"].map((f, i) => (
                <button key={f} className={feeling === i + 1 ? "is-on" : ""} onClick={() => setFeeling(i + 1)} aria-label={`Ocena ${i + 1} z 5`}>{f}</button>
              ))}
            </div>
            <textarea className="ca-input" rows={2} placeholder="Notatka dla trenerki (opcjonalnie)" value={notes} onChange={(e) => setNotes(e.target.value)} />
            {done < total && <p className="ca-sub">Zaliczone {done} z {total} serii — zapiszemy tylko te odhaczone.</p>}
            {error && <p className="ca-error">{error}</p>}
            <button className="ca-btn ca-btn-glow ca-btn-block" disabled={saving} onClick={save}>{saving ? "Zapisuję…" : "Zapisz trening"}</button>
          </div>
        </div>
      )}
    </section>
  );
}

function RestTimer({ rest, onDone, onAdd }: { rest: { until: number; total: number; label: string }; onDone: () => void; onAdd: (s: number) => void }) {
  const now = useNow(250);
  const left = Math.max(0, Math.ceil((rest.until - now) / 1000));
  const fired = useRef(false);
  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      navigator.vibrate?.([120, 80, 120]);
      const t = setTimeout(onDone, 900);
      return () => clearTimeout(t);
    }
  }, [left, onDone]);
  const pct = rest.total ? left / rest.total : 0;
  const r = 26, c = 2 * Math.PI * r;
  return (
    <div className={`ca-rest${left === 0 ? " is-go" : ""}`} role="timer" aria-live="polite">
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} stroke="rgba(255,255,255,.12)" strokeWidth="6" fill="none" />
        <circle cx="32" cy="32" r={r} stroke="url(#restG)" strokeWidth="6" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 32 32)" />
        <defs><linearGradient id="restG"><stop offset="0" stopColor="#3ec5ff" /><stop offset="1" stopColor="#8b7bff" /></linearGradient></defs>
      </svg>
      <div className="ca-rest-text">
        <span>{left === 0 ? "Dawaj! 💥" : "Przerwa"}</span>
        <b className="ca-mono">{fmtDuration(left)}</b>
      </div>
      <button className="ca-btn ca-btn-ghost ca-btn-sm" onClick={() => onAdd(15)}>+15s</button>
      <button className="ca-btn ca-btn-sm" onClick={onDone}>Pomiń</button>
    </div>
  );
}

type Rec = { name: string; weight: number; before: number };

function Summary({ day, sets, duration, records, onClose }: { day: PlanDay; sets: LoggedSet[]; duration: number; records: Rec[]; onClose: () => void }) {
  const scores = useMemo(() => {
    const out: Partial<Record<Muscle, number>> = {};
    for (const s of sets) {
      for (const m of s.primary) out[m] = (out[m] ?? 0) + 1;
      for (const m of s.secondary) out[m] = (out[m] ?? 0) + 0.5;
    }
    return out;
  }, [sets]);
  const volume = sets.reduce((a, s) => a + s.reps * s.weight, 0);
  const reps = sets.reduce((a, s) => a + s.reps, 0);
  return (
    <section className="ca-screen ca-summary">
      <Confetti />
      <div className="ca-trophy" aria-hidden="true">🏆</div>
      <h1 className="ca-h1 ca-center">Trening zaliczony!</h1>
      <p className="ca-sub ca-center">{day.name}</p>
      <div className="ca-stat-row">
        <div className="ca-stat"><b className="ca-mono">{fmtDuration(duration)}</b><span>czas</span></div>
        <div className="ca-stat"><b>{sets.length}</b><span>serii</span></div>
        <div className="ca-stat"><b>{reps}</b><span>powtórzeń</span></div>
        <div className="ca-stat"><b>{Math.round(volume).toLocaleString("pl-PL")}</b><span>kg objętości</span></div>
      </div>
      {records.length > 0 && (
        <div className="ca-card ca-records">
          <h2 className="ca-h2">🏅 {records.length === 1 ? "Nowy rekord!" : `${records.length} nowe rekordy!`}</h2>
          <ul>
            {records.map((r) => (
              <li key={r.name}>
                <span>{r.name}</span>
                <b>{r.weight.toLocaleString("pl-PL")} kg <small>(było {r.before.toLocaleString("pl-PL")})</small></b>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="ca-card">
        <h2 className="ca-h2">Dziś pracowały</h2>
        <BodyMap scores={scores} size="lg" />
        <div className="ca-chips ca-center">
          {topMuscles(scores, 6).map((m) => <span key={m} className="ca-chip">{MUSCLE_LABELS[m]} · {formatSets(scores[m] ?? 0)}</span>)}
        </div>
      </div>
      <button className="ca-btn ca-btn-glow ca-btn-block" onClick={onClose}>Super, wracam</button>
    </section>
  );
}
