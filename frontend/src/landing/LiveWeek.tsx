import { useEffect, useMemo, useState } from "react";
import Body, { type ExtendedBodyPart, type Slug } from "react-muscle-highlighter";

// A sample week in the FitDomek app, played back on the hero: each day adds its
// workout to the muscle map, so the figure warms up like embers.
type Scores = Partial<Record<Slug, number>>;

const WEEK: { day: string; name: string; add: Scores }[] = [
  { day: "Pn", name: "Pośladki i nogi", add: { gluteal: 4, hamstring: 3, quadriceps: 3, adductors: 1 } },
  { day: "Wt", name: "Góra ciała", add: { "upper-back": 4, deltoids: 3, biceps: 2, triceps: 2, chest: 2 } },
  { day: "Śr", name: "Core", add: { abs: 3, obliques: 2, "lower-back": 2 } },
  { day: "Cz", name: "Pośladki i brzuch", add: { gluteal: 4, abs: 2, quadriceps: 2, calves: 2 } },
  { day: "Pt", name: "Barki i plecy", add: { deltoids: 3, "upper-back": 3, trapezius: 2, triceps: 1, forearm: 1 } },
  { day: "Sb", name: "WalkCore", add: { calves: 2, tibialis: 2, abs: 2, hamstring: 1 } },
  { day: "Nd", name: "Regeneracja", add: {} },
];

const EMBER = ["#5c3626", "#8c4a2b", "#c2622f", "#e98c4e", "#ffc38c"];
const BODY = "#3a302a";
const SKIN = "#4a3e36";
const NON_MUSCLE: Slug[] = ["hands", "feet", "knees", "ankles", "neck", "head"];
const MUSCLES: Slug[] = ["abs", "adductors", "biceps", "calves", "chest", "deltoids", "forearm", "gluteal", "hamstring", "lower-back", "obliques", "quadriceps", "tibialis", "trapezius", "triceps", "upper-back"];

function scoresUpTo(n: number): Scores {
  const out: Scores = {};
  for (const d of WEEK.slice(0, n)) for (const [m, v] of Object.entries(d.add) as [Slug, number][]) out[m] = (out[m] ?? 0) + v;
  return out;
}
const MAX = Math.max(...Object.values(scoresUpTo(WEEK.length)).map((v) => v ?? 0));

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function LiveWeek() {
  // step = number of days already trained (0..7); holds on the full week, then starts over
  const [step, setStep] = useState(() => (reduced() ? WEEK.length : 0));

  useEffect(() => {
    if (reduced()) return;
    const id = window.setInterval(() => setStep((s) => (s >= WEEK.length + 2 ? 0 : s + 1)), 1100);
    return () => window.clearInterval(id);
  }, []);

  const shown = Math.min(step, WEEK.length);
  const data: ExtendedBodyPart[] = useMemo(() => {
    const scores = scoresUpTo(shown);
    return [
      { slug: "hair", styles: { fill: "#55473e" } },
      ...NON_MUSCLE.map((slug) => ({ slug, styles: { fill: SKIN } })),
      ...MUSCLES.map((slug) => {
        const v = scores[slug] ?? 0;
        const i = v ? Math.min(EMBER.length, Math.max(1, Math.ceil((v / MAX) * EMBER.length))) : 0;
        return { slug, styles: { fill: i ? EMBER[i - 1] : BODY } };
      }),
    ];
  }, [shown]);

  const current = shown > 0 ? WEEK[shown - 1] : null;

  return (
    <figure className="lp-live" aria-label="Przykładowy tydzień w aplikacji FitDomek: mapa trenowanych mięśni">
      <div className="lp-live-bodies" aria-hidden="true">
        {(["front", "back"] as const).map((side) => (
          <div key={side} className="lp-live-body">
            <Body data={data} side={side} gender="female" border="#5a4b41" defaultFill={BODY} defaultStroke="#5a4b41" defaultStrokeWidth={1} />
          </div>
        ))}
      </div>
      <ol className="lp-live-days" aria-hidden="true">
        {WEEK.map((d, i) => (
          <li key={d.day} className={i < shown ? (i === shown - 1 ? "is-now" : "is-done") : ""}>{d.day}</li>
        ))}
      </ol>
      <figcaption>
        <span className="lp-live-now">{current ? current.name : "Start tygodnia"}</span>
        <span>Mapa mięśni z aplikacji, przykładowy tydzień</span>
      </figcaption>
    </figure>
  );
}
