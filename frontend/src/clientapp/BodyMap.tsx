import { useMemo, useState } from "react";
import Body, { type ExtendedBodyPart } from "react-muscle-highlighter";
import { MUSCLE_LABELS, type Muscle } from "./api";
import { formatSets, HEAT, toIntensity } from "./muscles";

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
      { slug: "head", styles: { fill: "#3a3046" } },
      { slug: "hair", styles: { fill: "#4b3a5c" } },
      ...(Object.entries(intensity) as [Muscle, number][]).map(([slug, i]) => ({
        slug,
        intensity: i,
        styles: picked === slug ? { stroke: "#fff", strokeWidth: 3 } : undefined,
      })),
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
        border="rgba(255,255,255,0.14)"
        defaultFill="#2b2436"
        defaultStroke="#16111d"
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
      <div className="ca-bm-glow" aria-hidden="true" />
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
      {!visible && !picked && <figcaption className="ca-bm-caption">Zrób pierwszy trening — mięśnie zaczną się tu świecić ✨</figcaption>}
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
