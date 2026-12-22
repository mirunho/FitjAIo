import { useMemo, useState } from "react";
import Body, { type ExtendedBodyPart } from "react-muscle-highlighter";
import { MUSCLE_LABELS, type Muscle } from "./api";
import { formatSets, HEAT, toIntensity } from "./muscles";

// The library's own artwork paints every part #3f3f3f, which ignores defaultFill,
// so untrained muscles and the rest of the figure get explicit light fills.
const REST_FILL = "#ece4dd";
const SKIN_FILL = "#e4d9d1";
const NON_MUSCLE = ["hands", "feet", "knees", "ankles", "neck"];

const FRONT: Muscle[] = ["chest", "deltoids", "biceps", "forearm", "abs", "obliques", "quadriceps", "adductors", "tibialis", "calves", "trapezius"];
const BACK: Muscle[] = ["trapezius", "deltoids", "upper-back", "lower-back", "triceps", "forearm", "gluteal", "hamstring", "calves", "adductors"];

interface Props {
  scores: Partial<Record<Muscle, number>>;
  size?: "sm" | "md" | "lg";
  sides?: "both" | "front" | "back";
  interactive?: boolean;
  caption?: string;
}

export default function BodyMap({ scores, size = "md", sides = "both", interactive = true, caption }: Props) {
  const [picked, setPicked] = useState<Muscle | null>(null);
  const intensity = useMemo(() => toIntensity(scores), [scores]);

  const data: ExtendedBodyPart[] = useMemo(
    () => [
      { slug: "head", styles: { fill: SKIN_FILL } },
      { slug: "hair", styles: { fill: "#cdbfb5" } },
      ...NON_MUSCLE.map((slug) => ({ slug, styles: { fill: SKIN_FILL } }) as ExtendedBodyPart),
      ...(Object.keys(MUSCLE_LABELS) as Muscle[]).map((slug) => {
        const i = intensity[slug];
        const stroke = picked === slug ? { stroke: "#241a22", strokeWidth: 2.5 } : {};
        return i ? { slug, intensity: i, styles: Object.keys(stroke).length ? stroke : undefined } : { slug, styles: { fill: REST_FILL, ...stroke } };
      }),
    ],
    [intensity, picked]
  );

  const onPress = interactive ? (p: ExtendedBodyPart) => setPicked(p.slug && p.slug in MUSCLE_LABELS ? (p.slug as Muscle) : null) : undefined;

  const render = (side: "front" | "back") => (
    <div className="ca-bm-side" key={side}>
      <Body
        data={data}
        side={side}
        gender="female"
        colors={HEAT}
        border="#cfc2b8"
        defaultFill="#ece4dd"
        defaultStroke="#d8cbc1"
        defaultStrokeWidth={1}
        onBodyPartPress={onPress}
      />
      {sides === "both" && <span className="ca-bm-label">{side === "front" ? "przód" : "tył"}</span>}
    </div>
  );

  const pickedScore = picked ? scores[picked] ?? 0 : 0;
  const visible = (sides === "back" ? BACK : sides === "front" ? FRONT : [...new Set([...FRONT, ...BACK])]).some((m) => intensity[m]);

  return (
    <figure className={`ca-bm ca-bm-${size}`}>
      <div className="ca-bm-bodies">
        {sides !== "back" && render("front")}
        {sides !== "front" && render("back")}
      </div>
      {interactive && picked && (
        <figcaption className="ca-bm-pick">
          <b>{MUSCLE_LABELS[picked]}</b>
          {pickedScore > 0 ? ` · ${formatSets(pickedScore)}` : " · jeszcze nie trenowane"}
        </figcaption>
      )}
      {!picked && caption && <figcaption className="ca-bm-caption">{caption}</figcaption>}
      {!visible && !picked && <figcaption className="ca-bm-caption">Po pierwszym treningu zobaczysz tu, które mięśnie pracowały.</figcaption>}
    </figure>
  );
}

export function HeatLegend() {
  return (
    <div className="ca-legend" aria-label="Skala intensywności">
      <span>mniej</span>
      {HEAT.map((c) => <i key={c} style={{ background: c }} />)}
      <span>więcej</span>
    </div>
  );
}
