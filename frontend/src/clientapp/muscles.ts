import type { Me, Muscle, PlanDay } from "./api";

// Heat scale from "touched" to "on fire". Index = intensity - 1.
export const HEAT = ["#6b2c5c", "#b23a76", "#ff4d8d", "#ff8a5c", "#ffc35c"];

export function toIntensity(scores: Partial<Record<Muscle, number>>): Partial<Record<Muscle, number>> {
  const max = Math.max(0, ...Object.values(scores).map((v) => v ?? 0));
  const out: Partial<Record<Muscle, number>> = {};
  if (max <= 0) return out;
  for (const [m, v] of Object.entries(scores) as [Muscle, number][]) {
    if (v > 0) out[m] = Math.max(1, Math.ceil((v / max) * HEAT.length));
  }
  return out;
}

export function formatSets(score: number): string {
  const r = Math.round(score * 2) / 2;
  const n = Number.isInteger(r) ? r : r.toFixed(1).replace(".", ",");
  return `${n} ${r === 1 ? "seria" : r > 1 && r < 5 ? "serie" : "serii"}`;
}

export function dayMuscles(day: PlanDay): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  for (const e of day.exercises) {
    for (const m of e.primary) out[m] = (out[m] ?? 0) + e.sets;
    for (const m of e.secondary) out[m] = (out[m] ?? 0) + e.sets / 2;
  }
  return out;
}

export function nextDayIndex(me: Me, lastDayName: string | undefined): number {
  if (!me.plan.length) return -1;
  const i = me.plan.findIndex((d) => d.name === lastDayName);
  return i === -1 ? 0 : (i + 1) % me.plan.length;
}

export function topMuscles(scores: Partial<Record<Muscle, number>>, n: number): Muscle[] {
  return (Object.entries(scores) as [Muscle, number][]).sort((a, b) => b[1] - a[1]).slice(0, n).map(([m]) => m);
}

const BACK_ONLY: Muscle[] = ["gluteal", "hamstring", "upper-back", "lower-back", "triceps"];
const FRONT_ONLY: Muscle[] = ["chest", "abs", "obliques", "quadriceps", "biceps", "adductors", "tibialis"];

// Which side of the body shows more of these muscles.
export function bestSide(scores: Partial<Record<Muscle, number>>): "front" | "back" {
  const sum = (list: Muscle[]) => list.reduce((a, m) => a + (scores[m] ?? 0), 0);
  return sum(BACK_ONLY) > sum(FRONT_ONLY) ? "back" : "front";
}

// Exercises where this workout beat the previous best weight.
export function findRecords(
  sets: { exercise_name: string; weight: number }[],
  previous: Record<string, number>
): { name: string; weight: number; before: number }[] {
  const best: Record<string, number> = {};
  for (const s of sets) best[s.exercise_name] = Math.max(best[s.exercise_name] ?? 0, s.weight);
  return Object.entries(best)
    .filter(([name, w]) => w > 0 && previous[name] !== undefined && w > previous[name])
    .map(([name, weight]) => ({ name, weight, before: previous[name] }));
}
