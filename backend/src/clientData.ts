import { getDb } from "./db";
import { isMuscle, type Muscle } from "./exercises";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ClientRow {
  id: number;
  name: string;
  goals: string;
  access_token: string | null;
  water_goal_ml: number;
  kcal_goal: number;
  protein_goal: number;
}

export interface PlanExercise {
  id?: number;
  name: string;
  primary: Muscle[];
  secondary: Muscle[];
  sets: number;
  reps: string;
  weight: string;
  rest_sec: number;
  notes: string;
}

export interface PlanDay {
  id?: number;
  name: string;
  focus: string;
  exercises: PlanExercise[];
}

const parseMuscles = (json: string): Muscle[] => {
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) ? arr.filter(isMuscle) : [];
  } catch {
    return [];
  }
};

export function getPlan(clientId: number): PlanDay[] {
  const db = getDb();
  const days = db
    .prepare("SELECT id, name, focus FROM plan_days WHERE client_id=? ORDER BY position, id")
    .all(clientId) as { id: number; name: string; focus: string }[];
  const exStmt = db.prepare(
    "SELECT * FROM plan_exercises WHERE day_id=? ORDER BY position, id"
  );
  return days.map((d) => ({
    ...d,
    exercises: (exStmt.all(d.id) as Record<string, unknown>[]).map((e) => ({
      id: e.id as number,
      name: e.name as string,
      primary: parseMuscles(e.primary_muscles as string),
      secondary: parseMuscles(e.secondary_muscles as string),
      sets: e.sets as number,
      reps: e.reps as string,
      weight: e.weight as string,
      rest_sec: e.rest_sec as number,
      notes: e.notes as string,
    })),
  }));
}

type V<T> = { ok: true; value: T } | { ok: false; error: string };

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const n = (v: unknown, min: number, max: number, def: number) => {
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : def;
};
const muscles = (v: unknown): Muscle[] => (Array.isArray(v) ? [...new Set(v.filter(isMuscle))] : []);

export function validatePlan(body: unknown): V<PlanDay[]> {
  const days = (body as { days?: unknown })?.days;
  if (!Array.isArray(days)) return { ok: false, error: "days must be an array" };
  if (days.length > 14) return { ok: false, error: "Maksymalnie 14 dni treningowych." };
  const out: PlanDay[] = [];
  for (const [i, d] of days.entries()) {
    const day = d as Record<string, unknown>;
    const name = s(day.name, 80);
    if (!name) return { ok: false, error: `Dzień ${i + 1}: podaj nazwę.` };
    const exs = Array.isArray(day.exercises) ? day.exercises : [];
    if (exs.length > 30) return { ok: false, error: `${name}: maksymalnie 30 ćwiczeń.` };
    const exercises: PlanExercise[] = [];
    for (const e of exs as Record<string, unknown>[]) {
      const exName = s(e.name, 120);
      if (!exName) return { ok: false, error: `${name}: ćwiczenie bez nazwy.` };
      exercises.push({
        name: exName,
        primary: muscles(e.primary),
        secondary: muscles(e.secondary),
        sets: n(e.sets, 1, 12, 3),
        reps: s(e.reps, 30),
        weight: s(e.weight, 30),
        rest_sec: n(e.rest_sec, 0, 600, 60),
        notes: s(e.notes, 500),
      });
    }
    out.push({ name, focus: s(day.focus, 120), exercises });
  }
  return { ok: true, value: out };
}

export function savePlan(clientId: number, days: PlanDay[]) {
  const db = getDb();
  const insDay = db.prepare("INSERT INTO plan_days (client_id, name, focus, position) VALUES (?, ?, ?, ?)");
  const insEx = db.prepare(
    `INSERT INTO plan_exercises (day_id, name, primary_muscles, secondary_muscles, sets, reps, weight, rest_sec, notes, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  db.transaction(() => {
    db.prepare("DELETE FROM plan_days WHERE client_id=?").run(clientId);
    days.forEach((d, i) => {
      const dayId = insDay.run(clientId, d.name, d.focus, i).lastInsertRowid;
      d.exercises.forEach((e, j) =>
        insEx.run(dayId, e.name, JSON.stringify(e.primary), JSON.stringify(e.secondary), e.sets, e.reps, e.weight, e.rest_sec, e.notes, j)
      );
    });
  })();
}

export interface Stats {
  from: string;
  to: string;
  muscles: Partial<Record<Muscle, number>>;
  workouts: { id: number; date: string; day_name: string; sets: number; volume: number; duration_sec: number; feeling: number }[];
  water: Record<string, number>;
  nutrition: Record<string, { kcal: number; protein: number; carbs: number; fat: number }>;
  weight: { date: string; kg: number }[];
  streak: number;
}

function addDays(date: string, delta: number): string {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function computeStats(clientId: number, from: string, to: string): Stats {
  const db = getDb();

  const sets = db
    .prepare(
      `SELECT s.primary_muscles, s.secondary_muscles FROM set_logs s
       JOIN workout_logs w ON w.id = s.workout_id
       WHERE w.client_id=? AND w.date BETWEEN ? AND ?`
    )
    .all(clientId, from, to) as { primary_muscles: string; secondary_muscles: string }[];
  const muscleScore: Partial<Record<Muscle, number>> = {};
  for (const row of sets) {
    for (const m of parseMuscles(row.primary_muscles)) muscleScore[m] = (muscleScore[m] ?? 0) + 1;
    for (const m of parseMuscles(row.secondary_muscles)) muscleScore[m] = (muscleScore[m] ?? 0) + 0.5;
  }

  const workouts = db
    .prepare(
      `SELECT w.id, w.date, w.day_name, w.duration_sec, w.feeling,
              COUNT(s.id) AS sets, COALESCE(SUM(s.reps * s.weight), 0) AS volume
       FROM workout_logs w LEFT JOIN set_logs s ON s.workout_id = w.id
       WHERE w.client_id=? AND w.date BETWEEN ? AND ?
       GROUP BY w.id ORDER BY w.date DESC, w.id DESC`
    )
    .all(clientId, from, to) as Stats["workouts"];

  const water: Record<string, number> = {};
  for (const r of db
    .prepare("SELECT date, SUM(ml) AS ml FROM water_logs WHERE client_id=? AND date BETWEEN ? AND ? GROUP BY date")
    .all(clientId, from, to) as { date: string; ml: number }[]) water[r.date] = r.ml;

  const nutrition: Stats["nutrition"] = {};
  for (const r of db
    .prepare(
      `SELECT date, SUM(kcal) kcal, SUM(protein) protein, SUM(carbs) carbs, SUM(fat) fat
       FROM meals WHERE client_id=? AND date BETWEEN ? AND ? GROUP BY date`
    )
    .all(clientId, from, to) as ({ date: string } & Stats["nutrition"][string])[]) {
    const { date, ...rest } = r;
    nutrition[date] = rest;
  }

  const weight = db
    .prepare("SELECT date, kg FROM weight_logs WHERE client_id=? AND date BETWEEN ? AND ? ORDER BY date")
    .all(clientId, addDays(to, -180), to) as Stats["weight"];

  // Streak: consecutive days ending at `to` (or the day before, so today isn't required yet)
  // with any activity logged — workout, water or meal.
  const active = new Set(
    (db
      .prepare(
        `SELECT date FROM workout_logs WHERE client_id=? AND date >= ?
         UNION SELECT date FROM water_logs WHERE client_id=? AND date >= ?
         UNION SELECT date FROM meals WHERE client_id=? AND date >= ?`
      )
      .all(clientId, addDays(to, -400), clientId, addDays(to, -400), clientId, addDays(to, -400)) as { date: string }[]).map((r) => r.date)
  );
  let day = active.has(to) ? to : addDays(to, -1);
  let streak = 0;
  while (active.has(day)) {
    streak++;
    day = addDays(day, -1);
  }

  return { from, to, muscles: muscleScore, workouts, water, nutrition, weight, streak };
}

export { addDays };
