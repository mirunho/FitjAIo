import { useCallback, useEffect, useState } from "react";
import { api, clearToken, installPwaMeta, isUnauthorized, MUSCLE_LABELS, readToken, type DayData, type Me, type Stats } from "./api";
import { greeting, lastDays, dowShort, today } from "./dates";
import BodyMap from "./BodyMap";
import Train from "./Train";
import { bestSide, dayMuscles, nextDayIndex, topMuscles } from "./muscles";
import { buildActive, loadActive, storeActive } from "./workout";
import Food from "./Food";
import Progress from "./Progress";
import { Ring } from "./ui";
import "./clientapp.css";

type Tab = "today" | "train" | "food" | "progress";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "today", label: "Dziś", icon: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { id: "train", label: "Trening", icon: "M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" },
  { id: "food", label: "Dieta", icon: "M12 3c4 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2-6 6-10z" },
  { id: "progress", label: "Postępy", icon: "M4 19l5-6 4 3 7-9M15 7h5v5" },
];

export default function ClientApp() {
  const [token] = useState(readToken);
  const hasToken = Boolean(token);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<"auth" | "net" | null>(hasToken ? null : "auth");
  const [tab, setTab] = useState<Tab>("today");
  const [date, setDate] = useState(today());
  const [day, setDay] = useState<DayData | null>(null);
  const [week, setWeek] = useState<Stats | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    document.title = "FitDomek · Mój trening";
    installPwaMeta(token);
    if (!hasToken) return;
    api.me().then(setMe).catch((err) => setError(isUnauthorized(err) ? "auth" : "net"));
  }, [hasToken, token]);

  useEffect(() => {
    if (!me) return;
    let alive = true;
    api.day(date).then((d) => alive && setDay(d)).catch(() => {});
    api.stats(today(), 7).then((s) => alive && setWeek(s)).catch(() => {});
    return () => { alive = false; };
  }, [me, date, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const go = (t: Tab) => { setTab(t); window.scrollTo({ top: 0, behavior: "smooth" }); };

  if (error === "auth") return <Gate />;
  if (error === "net") return <Gate offline />;
  if (!me) return <div className="ca"><div className="ca-loading"><div className="ca-spinner" /></div></div>;

  return (
    <div className="ca">
      <div className="ca-aurora" aria-hidden="true" />
      <main className="ca-main">
        {tab === "today" && (
          <Today
            me={me}
            day={date === today() ? day : null}
            week={week}
            onStart={async (i) => {
              if (!loadActive()) storeActive(await buildActive(me.plan[i], i));
              go("train");
            }}
            onWater={async (ml) => { await api.addWater(today(), ml); reload(); }}
            go={go}
          />
        )}
        {tab === "train" && <Train me={me} onSaved={reload} />}
        {tab === "food" && <Food me={me} date={date} setDate={setDate} day={day} reload={reload} />}
        {tab === "progress" && <Progress me={me} version={version} onChanged={reload} />}
      </main>
      <nav className="ca-tabs" aria-label="Nawigacja">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "is-on" : ""} onClick={() => { if (t.id !== "food") setDate(today()); go(t.id); }} aria-current={tab === t.id ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function Today({
  me, day, week, onStart, onWater, go,
}: {
  me: Me; day: DayData | null; week: Stats | null; onStart: (i: number) => void; onWater: (ml: number) => Promise<void>; go: (t: Tab) => void;
}) {
  const [busy, setBusy] = useState(false);
  const first = me.name.split(" ")[0];
  const water = day?.water.reduce((a, w) => a + w.ml, 0) ?? 0;
  const kcal = day?.meals.reduce((a, m) => a + m.kcal, 0) ?? 0;
  const trainedToday = (day?.workouts.length ?? 0) > 0;
  const next = nextDayIndex(me, week?.workouts[0]?.day_name);
  const nextDay = next >= 0 ? me.plan[next] : null;
  const days = lastDays(today(), 7);
  const trainedDates = new Set(week?.workouts.map((w) => w.date));

  return (
    <section className="ca-screen">
      <header className="ca-hello">
        <div>
          <p className="ca-sub">{greeting()},</p>
          <h1 className="ca-h1">{first} <span className="ca-wave-hand">👋</span></h1>
        </div>
        <div className="ca-streak" title="Dni z rzędu z aktywnością">
          <span>🔥</span><b>{week?.streak ?? 0}</b>
        </div>
      </header>

      <div className="ca-week">
        {days.map((d) => (
          <div key={d} className={`ca-week-day${trainedDates.has(d) ? " is-trained" : ""}${d === today() ? " is-today" : ""}`}>
            <span>{dowShort(d)}</span>
            <i>{trainedDates.has(d) ? "✓" : ""}</i>
          </div>
        ))}
      </div>

      <div className="ca-card ca-rings">
        <button className="ca-ring-btn" onClick={() => go("train")}>
          <Ring value={trainedToday ? 1 : 0} max={1} gradient={["#ff4d8d", "#ff8a5c"]} label="Trening dziś">
            <span className="ca-ring-ico">{trainedToday ? "✓" : "🏋️‍♀️"}</span>
          </Ring>
          <span>Trening</span>
        </button>
        <button className="ca-ring-btn" onClick={() => go("food")}>
          <Ring value={water} max={me.targets.water_ml || 2000} gradient={["#6fd8ff", "#2f6bff"]} label="Woda">
            <b>{(water / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 1 })}</b><small>l</small>
          </Ring>
          <span>Woda</span>
        </button>
        <button className="ca-ring-btn" onClick={() => go("food")}>
          <Ring value={kcal} max={me.targets.kcal || 2000} gradient={["#ffc35c", "#ff4d8d"]} label="Kalorie">
            <b>{kcal}</b><small>kcal</small>
          </Ring>
          <span>Kalorie</span>
        </button>
      </div>

      <div className="ca-quick">
        <button className="ca-btn ca-btn-water" disabled={busy} onClick={async () => { setBusy(true); await onWater(250); setBusy(false); }}>💧 +250 ml</button>
        <button className="ca-btn ca-btn-ghost" onClick={() => go("food")}>🍽️ Dodaj posiłek</button>
      </div>

      {trainedToday && (
        <div className="ca-card ca-done-today">
          <span className="ca-done-badge">✓</span>
          <div>
            <b>Dzisiejszy trening zaliczony</b>
            <p className="ca-sub">{day?.workouts.map((w) => w.day_name).join(", ")} — świetna robota!</p>
          </div>
        </div>
      )}

      {nextDay ? (
        <div className="ca-card ca-next">
          <div className="ca-next-text">
            <span className="ca-label">{trainedToday ? "Następny trening" : "Na dziś"}</span>
            <h2>{nextDay.name}</h2>
            <p className="ca-sub">{nextDay.exercises.length} ćwiczeń · {nextDay.exercises.reduce((a, e) => a + e.sets, 0)} serii</p>
            <div className="ca-chips">
              {topMuscles(dayMuscles(nextDay), 3).map((m) => <span key={m} className="ca-chip">{MUSCLE_LABELS[m]}</span>)}
            </div>
            <button className="ca-btn ca-btn-glow" onClick={() => onStart(next)}>Start ▶</button>
          </div>
          <div className="ca-next-map"><BodyMap scores={dayMuscles(nextDay)} size="sm" sides={bestSide(dayMuscles(nextDay))} interactive={false} /></div>
        </div>
      ) : (
        <div className="ca-card ca-empty"><div className="ca-empty-icon">🗓️</div><p>Trenerka przygotowuje Twój plan.</p></div>
      )}

      <div className="ca-card">
        <div className="ca-row-between">
          <h2 className="ca-h2">Ten tydzień</h2>
          <button className="ca-link" onClick={() => go("progress")}>szczegóły ›</button>
        </div>
        <BodyMap scores={week?.muscles ?? {}} size="md" />
      </div>
    </section>
  );
}

function Gate({ offline }: { offline?: boolean }) {
  return (
    <div className="ca">
      <div className="ca-aurora" aria-hidden="true" />
      <main className="ca-main ca-gate">
        <div className="ca-logo">Fit<span>Domek</span></div>
        {offline ? (
          <>
            <h1 className="ca-h1">Brak połączenia</h1>
            <p className="ca-sub">Sprawdź internet i odśwież stronę.</p>
            <button className="ca-btn ca-btn-glow" onClick={() => window.location.reload()}>Odśwież</button>
          </>
        ) : (
          <>
            <h1 className="ca-h1">Twój trening czeka</h1>
            <p className="ca-sub">Aplikację otwierasz osobistym linkiem od trenerki. Jeśli link przestał działać, poproś o nowy.</p>
            <a className="ca-btn ca-btn-glow" href="/#zapisy" onClick={() => clearToken()}>Nie masz jeszcze planu? Zapisz się</a>
          </>
        )}
      </main>
    </div>
  );
}
