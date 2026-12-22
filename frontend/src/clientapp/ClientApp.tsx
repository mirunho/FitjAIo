import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Beef, CalendarDays, ChartNoAxesCombined, Check, ChevronRight, Droplet, Dumbbell, Flame, House, Plus, Utensils, type LucideIcon } from "lucide-react";
import { api, clearToken, demoLogin, installPwaMeta, isUnauthorized, MUSCLE_LABELS, NATIVE, readToken, saveToken, tokenFromInput, type DayData, type Me, type Stats } from "./api";
import { dowShort, greeting, lastDays, today } from "./dates";
import BodyMap from "./BodyMap";
import Train from "./Train";
import { bestSide, dayMuscles, nextDayIndex, topMuscles } from "./muscles";
import { buildActive, loadActive, storeActive } from "./workout";
import Food from "./Food";
import Progress from "./Progress";
import "@fontsource-variable/manrope";
import "./clientapp.css";

type Tab = "today" | "train" | "food" | "progress";

const TABS: { id: Tab; label: string; Icon: LucideIcon }[] = [
  { id: "today", label: "Dziś", Icon: House },
  { id: "train", label: "Trening", Icon: Dumbbell },
  { id: "food", label: "Dieta", Icon: Utensils },
  { id: "progress", label: "Postępy", Icon: ChartNoAxesCombined },
];

export default function ClientApp() {
  const [token, setToken] = useState(readToken);
  const [me, setMe] = useState<Me | null>(null);
  const [offline, setOffline] = useState(false);
  const [tab, setTab] = useState<Tab>("today");
  const [date, setDate] = useState(today());
  const [day, setDay] = useState<DayData | null>(null);
  const [week, setWeek] = useState<Stats | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    document.title = "FitDomek · Mój trening";
    document.documentElement.style.background = "#f6f2ee";
  }, []);

  useEffect(() => {
    let alive = true;
    if (!token) {
      // The store app asks for the code first (see Welcome below).
      if (NATIVE) return;
      // On the web, no personal link yet: open the demo client so the app can be seen.
      demoLogin().then((t) => alive && setToken(t)).catch(() => alive && setOffline(true));
      return () => { alive = false; };
    }
    installPwaMeta(token);
    api.me()
      .then((m) => alive && setMe(m))
      .catch((err) => {
        if (!alive) return;
        if (isUnauthorized(err)) { clearToken(); setToken(null); } else setOffline(true);
      });
    return () => { alive = false; };
  }, [token]);

  useEffect(() => {
    if (!me) return;
    let alive = true;
    api.day(date).then((d) => alive && setDay(d)).catch(() => {});
    api.stats(today(), 7).then((s) => alive && setWeek(s)).catch(() => {});
    return () => { alive = false; };
  }, [me, date, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const go = (t: Tab) => { setTab(t); window.scrollTo({ top: 0 }); };

  if (offline) return <Offline />;
  if (!token && NATIVE) return <Welcome onToken={setToken} onOffline={() => setOffline(true)} />;
  if (!me) return <div className="ca"><p className="ca-loading" role="status">Ładuję…</p></div>;

  return (
    <div className="ca">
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
        {tab === "progress" && NATIVE && (
          <button className="ca-btn ca-btn-quiet ca-logout" onClick={() => { clearToken(); setMe(null); setToken(null); go("today"); }}>
            Wyloguj
          </button>
        )}
      </main>
      <nav className="ca-tabs" aria-label="Nawigacja">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={tab === id ? "is-on" : ""} onClick={() => { if (id !== "food") setDate(today()); go(id); }} aria-current={tab === id ? "page" : undefined}>
            <Icon size={22} strokeWidth={tab === id ? 2.2 : 1.8} aria-hidden="true" />
            <span>{label}</span>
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
  const meals = day?.meals ?? [];
  const kcal = meals.reduce((a, m) => a + m.kcal, 0);
  const protein = meals.reduce((a, m) => a + m.protein, 0);
  const trainedToday = (day?.workouts.length ?? 0) > 0;
  const next = nextDayIndex(me, week?.workouts[0]?.day_name);
  const nextDay = next >= 0 ? me.plan[next] : null;
  const days = lastDays(today(), 7);
  const trainedDates = new Set(week?.workouts.map((w) => w.date));
  const streak = week?.streak ?? 0;

  return (
    <section className="ca-screen">
      <header className="ca-hello">
        <p className="ca-date">{new Date().toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="ca-h1">{greeting()}, {first}</h1>
        {streak > 0 && (
          <p className="ca-streak" title="Dni z rzędu z treningiem, wodą lub posiłkiem">
            <Flame size={16} aria-hidden="true" /> {streak} {streak === 1 ? "dzień" : "dni"} z rzędu
          </p>
        )}
      </header>

      <ol className="ca-week" aria-label="Treningi w ostatnich 7 dniach">
        {days.map((d) => (
          <li key={d} className={`${trainedDates.has(d) ? "is-trained" : ""}${d === today() ? " is-today" : ""}`}>
            <span>{dowShort(d)}</span>
            <b>{Number(d.slice(8))}</b>
            <i>{trainedDates.has(d) && <Check size={12} strokeWidth={3} aria-label="trening" />}</i>
          </li>
        ))}
      </ol>

      {trainedToday ? (
        <div className="ca-card ca-done-today">
          <span className="ca-done-badge"><Check size={20} strokeWidth={2.5} aria-hidden="true" /></span>
          <div>
            <b>Trening zrobiony</b>
            <p className="ca-sub">{day?.workouts.map((w) => w.day_name).join(", ")}. Następny: {nextDay?.name ?? "wg planu"}.</p>
          </div>
        </div>
      ) : nextDay ? (
        <article className="ca-card ca-next">
          <div className="ca-next-text">
            <p className="ca-sub">Trening na dziś</p>
            <h2>{nextDay.name}</h2>
            <p className="ca-meta">{nextDay.exercises.length} ćwiczeń · {nextDay.exercises.reduce((a, e) => a + e.sets, 0)} serii</p>
            <p className="ca-meta">{topMuscles(dayMuscles(nextDay), 3).map((m) => MUSCLE_LABELS[m]).join(", ")}</p>
            <button className="ca-btn ca-btn-primary" onClick={() => onStart(next)}>Zacznij trening</button>
          </div>
          <div className="ca-next-map"><BodyMap scores={dayMuscles(nextDay)} size="sm" sides={bestSide(dayMuscles(nextDay))} interactive={false} /></div>
        </article>
      ) : (
        <div className="ca-card ca-empty">
          <CalendarDays size={28} aria-hidden="true" />
          <p>Trenerka przygotowuje Twój plan. Pojawi się tutaj.</p>
        </div>
      )}

      <div className="ca-card ca-today-list">
        <h2 className="ca-h2">Dzisiaj</h2>
        <Meter
          Icon={Droplet} tone="water" label="Woda"
          value={(water / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 2 })}
          goal={`${me.targets.water_ml ? ` / ${(me.targets.water_ml / 1000).toLocaleString("pl-PL")}` : ""} l`}
          pct={me.targets.water_ml ? water / me.targets.water_ml : 0}
          action={
            <button className="ca-btn ca-btn-quiet ca-btn-sm" disabled={busy} onClick={async () => { setBusy(true); await onWater(250); setBusy(false); }}>
              <Plus size={16} aria-hidden="true" /> 250
            </button>
          }
        />
        <Meter
          Icon={Utensils} tone="food" label="Kalorie"
          value={kcal.toLocaleString("pl-PL")}
          goal={`${me.targets.kcal ? ` / ${me.targets.kcal.toLocaleString("pl-PL")}` : ""} kcal`}
          pct={me.targets.kcal ? kcal / me.targets.kcal : 0}
          action={<button className="ca-btn ca-btn-quiet ca-btn-sm" onClick={() => go("food")} aria-label="Dodaj posiłek"><Plus size={16} aria-hidden="true" /> Posiłek</button>}
        />
        {me.targets.protein > 0 && (
          <Meter Icon={Beef} tone="food" label="Białko" value={String(Math.round(protein))} goal={` / ${me.targets.protein} g`} pct={protein / me.targets.protein} />
        )}
      </div>

      <div className="ca-card">
        <div className="ca-row-between">
          <h2 className="ca-h2">Ten tydzień</h2>
          <button className="ca-link" onClick={() => go("progress")}>Postępy <ChevronRight size={16} aria-hidden="true" /></button>
        </div>
        <BodyMap scores={week?.muscles ?? {}} size="md" />
      </div>
    </section>
  );
}

function Meter({
  Icon, tone, label, value, goal, pct, action,
}: {
  Icon: LucideIcon; tone: "water" | "food"; label: string; value: string; goal?: string; pct: number; action?: ReactNode;
}) {
  return (
    <div className={`ca-meter ca-meter-${tone}${pct >= 1 ? " is-done" : ""}`}>
      <span className="ca-meter-ico"><Icon size={18} aria-hidden="true" /></span>
      <div className="ca-meter-main">
        <div className="ca-row-between">
          <span>{label}</span>
          <b>{value}<small>{goal}</small></b>
        </div>
        <div className="ca-progress" role="progressbar" aria-label={label} aria-valuenow={Math.round(Math.min(1, pct) * 100)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${Math.min(1, pct) * 100}%` }} />
        </div>
      </div>
      {action}
    </div>
  );
}

function Welcome({ onToken, onOffline }: { onToken: (t: string) => void; onOffline: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = tokenFromInput(value);
    if (!t) { setError("To nie wygląda na link ani kod od trenerki. Skopiuj go jeszcze raz."); return; }
    saveToken(t);
    onToken(t);
  };

  const demo = async () => {
    setBusy(true);
    try { onToken(await demoLogin()); } catch { onOffline(); } finally { setBusy(false); }
  };

  return (
    <div className="ca">
      <main className="ca-main ca-gate ca-welcome">
        <p className="ca-logo">FitDomek</p>
        <h1 className="ca-h1">Twój trening z trenerką</h1>
        <p className="ca-sub">Wklej link albo kod, który dostałaś od trenerki. Zrobisz to tylko raz.</p>
        <form onSubmit={submit} className="ca-welcome-form">
          <label className="ca-field">
            <span>Link lub kod</span>
            <input className="ca-input" value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="https://…/app?k=…" />
          </label>
          {error && <p className="ca-error" role="alert">{error}</p>}
          <button className="ca-btn ca-btn-primary" disabled={!value.trim()}>Zaloguj się</button>
        </form>
        <button className="ca-btn ca-btn-quiet" onClick={demo} disabled={busy}>{busy ? "Ładuję…" : "Zobacz aplikację na przykładzie"}</button>
      </main>
    </div>
  );
}

function Offline() {
  return (
    <div className="ca">
      <main className="ca-main ca-gate">
        <p className="ca-logo">FitDomek</p>
        <h1 className="ca-h1">Brak połączenia</h1>
        <p className="ca-sub">Sprawdź internet i spróbuj jeszcze raz.</p>
        <button className="ca-btn ca-btn-primary" onClick={() => window.location.reload()}>Odśwież</button>
      </main>
    </div>
  );
}
