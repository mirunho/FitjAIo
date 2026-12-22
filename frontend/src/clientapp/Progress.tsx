import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage, MUSCLE_LABELS, type Me, type Muscle, type Stats } from "./api";
import { dowShort, fmtDuration, lastDays, shortDate, today } from "./dates";
import BodyMap, { HeatLegend } from "./BodyMap";
import { formatSets, HEAT, toIntensity } from "./muscles";
import { Bars, LineChart } from "./ui";
import { FEELINGS } from "./workout";
import { ChartNoAxesCombined } from "lucide-react";

const RANGES = [7, 30, 90] as const;

export default function Progress({ me, version, onChanged }: { me: Me; version: number; onChanged: () => void }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const [stats, setStats] = useState<Stats | null>(null);
  const [kg, setKg] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    api.stats(today(), range).then((s) => alive && setStats(s)).catch(() => {});
    return () => { alive = false; };
  }, [range, version]);

  const days7 = lastDays(today(), 7);
  const intensity = stats ? toIntensity(stats.muscles) : {};
  const ranking = stats
    ? (Object.entries(stats.muscles) as [Muscle, number][]).sort((a, b) => b[1] - a[1])
    : [];
  const maxScore = ranking[0]?.[1] ?? 1;
  const totalSets = stats?.workouts.reduce((a, w) => a + w.sets, 0) ?? 0;
  const totalVolume = stats?.workouts.reduce((a, w) => a + w.volume, 0) ?? 0;
  const untrained = (Object.keys(MUSCLE_LABELS) as Muscle[]).filter((m) => !stats?.muscles[m] && !["tibialis", "forearm"].includes(m));

  const saveWeight = async (e: FormEvent) => {
    e.preventDefault();
    const v = Number(kg.replace(",", "."));
    try {
      await api.setWeight(today(), v);
      setKg("");
      setMsg("Zapisane.");
      onChanged();
    } catch (err) {
      setMsg(errorMessage(err));
    }
  };

  return (
    <section className="ca-screen">
      <h1 className="ca-h1">Postępy</h1>
      <div className="ca-seg" role="tablist" aria-label="Zakres">
        {RANGES.map((r) => (
          <button key={r} role="tab" aria-selected={range === r} className={range === r ? "is-on" : ""} onClick={() => setRange(r)}>
            {r === 7 ? "7 dni" : r === 30 ? "30 dni" : "3 mies."}
          </button>
        ))}
      </div>

      <div className="ca-stat-row">
        <div className="ca-stat"><b>{stats?.workouts.length ?? "–"}</b><span>treningów</span></div>
        <div className="ca-stat"><b>{totalSets || "–"}</b><span>serii</span></div>
        <div className="ca-stat"><b>{totalVolume ? `${(totalVolume / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 1 })} t` : "–"}</b><span>podniesione</span></div>
        <div className="ca-stat"><b>{stats?.streak ?? "–"}</b><span>dni z rzędu</span></div>
      </div>

      <div className="ca-card">
        <div className="ca-row-between">
          <h2 className="ca-h2">Mapa mięśni</h2>
          <HeatLegend />
        </div>
        <BodyMap scores={stats?.muscles ?? {}} size="lg" caption="Dotknij mięśnia, żeby zobaczyć szczegóły" />
        {ranking.length > 0 && (
          <ul className="ca-rank">
            {ranking.slice(0, 8).map(([m, v]) => (
              <li key={m}>
                <span>{MUSCLE_LABELS[m]}</span>
                <div className="ca-rank-bar"><i style={{ width: `${(v / maxScore) * 100}%`, background: HEAT[(intensity[m] ?? 1) - 1] }} /></div>
                <b>{formatSets(v)}</b>
              </li>
            ))}
          </ul>
        )}
        {ranking.length > 0 && untrained.length > 0 && (
          <p className="ca-hint">Mniej uwagi dostały: {untrained.slice(0, 4).map((m) => MUSCLE_LABELS[m].toLowerCase()).join(", ")}.</p>
        )}
      </div>

      <div className="ca-card">
        <h2 className="ca-h2">Woda · 7 dni</h2>
        <Bars
          values={days7.map((d) => (stats?.water[d] ?? 0) / 1000)}
          labels={days7.map(dowShort)}
          max={(me.targets.water_ml || 2000) / 1000}
          color="var(--ca-water)"
          highlight={6}
          unit=" l"
        />
      </div>

      <div className="ca-card">
        <h2 className="ca-h2">Kalorie · 7 dni</h2>
        <Bars
          values={days7.map((d) => Math.round(stats?.nutrition[d]?.kcal ?? 0))}
          labels={days7.map(dowShort)}
          max={me.targets.kcal || undefined}
          color="var(--ca-accent)"
          highlight={6}
          unit=" kcal"
        />
      </div>

      <div className="ca-card">
        <div className="ca-row-between">
          <h2 className="ca-h2">Waga</h2>
          {stats?.weight.length ? <b className="ca-big-sm">{stats.weight[stats.weight.length - 1].kg.toLocaleString("pl-PL")} kg</b> : null}
        </div>
        {stats && stats.weight.length >= 2 ? (
          <>
            <LineChart points={stats.weight.slice(-20).map((w) => ({ label: w.date, value: w.kg }))} />
            <WeightDelta weights={stats.weight} />
          </>
        ) : (
          <p className="ca-sub">Ważąc się raz w tygodniu, zobaczysz tu wykres trendu.</p>
        )}
        <form className="ca-inline-form" onSubmit={saveWeight}>
          <input className="ca-input" inputMode="decimal" placeholder="Dzisiejsza waga, kg" value={kg} onChange={(e) => { setKg(e.target.value); setMsg(""); }} />
          <button className="ca-btn" disabled={!kg}>Zapisz</button>
        </form>
        {msg && <p className="ca-sub" role="status">{msg}</p>}
      </div>

      <h2 className="ca-h2">Historia treningów</h2>
      {stats?.workouts.length ? (
        <ul className="ca-history">
          {stats.workouts.map((w) => (
            <li key={w.id} className="ca-card">
              <div className="ca-hist-date"><b>{shortDate(w.date).split(" ")[0]}</b><span>{shortDate(w.date).split(" ")[1]}</span></div>
              <div className="ca-hist-main">
                <b>{w.day_name}</b>
                <span>{w.sets} serii · {Math.round(w.volume).toLocaleString("pl-PL")} kg{w.duration_sec ? ` · ${fmtDuration(w.duration_sec)}` : ""}</span>
              </div>
              <span className="ca-hist-feel">{FEELINGS[w.feeling - 1] ?? ""}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="ca-card ca-empty"><ChartNoAxesCombined size={28} aria-hidden="true" /><p>Tu pojawi się każdy zapisany trening.</p></div>
      )}
    </section>
  );
}

function WeightDelta({ weights }: { weights: { date: string; kg: number }[] }) {
  const first = weights[0], last = weights[weights.length - 1];
  const d = Math.round((last.kg - first.kg) * 10) / 10;
  return (
    <p className="ca-sub">
      Od {shortDate(first.date)}: <b>{d > 0 ? "+" : ""}{d.toLocaleString("pl-PL")} kg</b>
    </p>
  );
}
