import { randomBytes } from "crypto";
import { getDb } from "./db";
import { savePlan, type PlanDay } from "./clientData";
import type { Muscle } from "./exercises";

// A demo client with a plan and two weeks of history, so the trainer can see the whole
// client app filled with data. Everything is created through one transaction.

const ex = (
  name: string, primary: Muscle[], secondary: Muscle[], sets: number, reps: string, weight: string, rest_sec: number, notes = ""
) => ({ name, primary, secondary, sets, reps, weight, rest_sec, notes });

const DEMO_PLAN: PlanDay[] = [
  {
    name: "Pośladki i nogi", focus: "Dół ciała · siła", exercises: [
      ex("Hip thrust", ["gluteal"], ["hamstring", "quadriceps"], 4, "10", "50 kg", 90, "Pauza 1 s na górze, broda przy klatce."),
      ex("Przysiad bułgarski", ["quadriceps", "gluteal"], ["adductors", "hamstring"], 3, "10/nogę", "2×8 kg", 75),
      ex("Martwy ciąg rumuński", ["hamstring", "gluteal"], ["lower-back", "forearm"], 3, "12", "30 kg", 90, "Plecy proste, biodra w tył."),
      ex("Odwodzenie nóg (guma)", ["gluteal"], [], 3, "15", "", 45),
      ex("Wspięcia na palce", ["calves"], [], 3, "15", "", 45),
    ],
  },
  {
    name: "Góra i core", focus: "Plecy · barki · brzuch", exercises: [
      ex("Ściąganie drążka wyciągu górnego", ["upper-back"], ["biceps", "deltoids"], 4, "10", "30 kg", 75),
      ex("Wyciskanie hantli nad głowę", ["deltoids"], ["triceps", "trapezius"], 3, "10", "2×6 kg", 75),
      ex("Wiosłowanie hantlem", ["upper-back"], ["biceps", "deltoids"], 3, "12", "10 kg", 60),
      ex("Pompki na kolanach", ["chest"], ["triceps", "deltoids"], 3, "12", "", 60),
      ex("Plank", ["abs"], ["obliques", "deltoids"], 3, "40 s", "", 45),
    ],
  },
  {
    name: "Full body + kondycja", focus: "Obwód · spalanie", exercises: [
      ex("Kettlebell swing", ["gluteal", "hamstring"], ["lower-back", "deltoids", "abs"], 4, "15", "12 kg", 45),
      ex("Thruster", ["quadriceps", "deltoids"], ["gluteal", "triceps", "abs"], 3, "12", "2×5 kg", 60),
      ex("Mountain climbers", ["abs"], ["quadriceps", "deltoids"], 3, "30 s", "", 30),
      ex("Russian twist", ["obliques"], ["abs"], 3, "20", "4 kg", 30),
    ],
  },
];

// [days ago, plan day index]; today is left free so the "Start" flow can be tried.
const SCHEDULE: [number, number][] = [[13, 0], [11, 1], [9, 2], [6, 0], [4, 1], [2, 2], [1, 0]];

const MEALS: [string, string, number, number, number, number][][] = [
  [["07:45", "Owsianka z malinami i masłem orzechowym", 480, 18, 62, 16], ["13:00", "Kurczak, ryż, brokuły", 610, 46, 70, 12], ["19:10", "Sałatka z tuńczykiem i jajkiem", 420, 34, 18, 22]],
  [["08:10", "Jajecznica z 3 jaj + pieczywo", 450, 26, 32, 22], ["12:30", "Skyr waniliowy z borówkami", 190, 20, 22, 2], ["15:00", "Łosoś, kasza, warzywa", 640, 40, 55, 24], ["20:00", "Twarożek z rzodkiewką", 260, 24, 10, 12]],
  [["08:00", "Smoothie bananowe z białkiem", 380, 30, 50, 6], ["13:30", "Indyk z ziemniakami i surówką", 590, 44, 60, 14], ["19:00", "Tortilla z kurczakiem", 520, 36, 48, 18]],
];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const ago = (n: number) => iso(new Date(Date.now() - n * 86_400_000));
const num = (s: string) => parseFloat(s.replace(/^\d+×/, "")) || 0;

export const DEMO_NOTE = "Klientka testowa — można ją usunąć.";

// The demo client behind /app opened without a personal link. It is rebuilt
// when its history has gone stale, so the app always shows the last two weeks.
export function demoToken(): string {
  const db = getDb();
  const row = db.prepare(
    `SELECT c.id, c.access_token, (SELECT MAX(date) FROM workout_logs w WHERE w.client_id = c.id) AS last
     FROM clients c WHERE c.notes = ? ORDER BY c.id DESC LIMIT 1`
  ).get(DEMO_NOTE) as { id: number; access_token: string | null; last: string | null } | undefined;
  if (row?.access_token && row.last && row.last >= ago(3)) return row.access_token;
  if (row) db.prepare("DELETE FROM clients WHERE notes = ?").run(DEMO_NOTE);
  return createDemoClient().token;
}

export function createDemoClient(): { id: number; token: string } {
  const db = getDb();
  const token = randomBytes(18).toString("base64url");
  let id = 0;
  db.transaction(() => {
    id = Number(
      db.prepare(
        `INSERT INTO clients (name, notes, goals, access_token, water_goal_ml, kcal_goal, protein_goal)
         VALUES (?,?,?,?,?,?,?)`
      ).run("Ola Demo", DEMO_NOTE, "Mocne pośladki, lepsza kondycja", token, 2500, 1900, 110)
        .lastInsertRowid
    );
    savePlan(id, DEMO_PLAN);

    const addWorkout = db.prepare(
      "INSERT INTO workout_logs (client_id, day_name, date, duration_sec, feeling, notes) VALUES (?,?,?,?,?,?)"
    );
    const addSet = db.prepare(
      `INSERT INTO set_logs (workout_id, exercise_name, primary_muscles, secondary_muscles, set_index, reps, weight)
       VALUES (?,?,?,?,?,?,?)`
    );
    SCHEDULE.forEach(([d, di], n) => {
      const day = DEMO_PLAN[di];
      const w = Number(addWorkout.run(id, day.name, ago(d), 2400 + ((d * 97) % 900), [4, 5, 3, 5, 4, 5, 4][n], n === 6 ? "Ciężej niż zwykle, ale dałam radę 💪" : "").lastInsertRowid);
      for (const e of day.exercises) {
        const base = num(e.weight);
        const step = base >= 20 ? 2.5 : base > 0 ? 1 : 0;
        const weight = base ? base - step * Math.floor(d / 5) : 0; // a bit heavier in recent sessions
        for (let s = 0; s < e.sets; s++) {
          addSet.run(w, e.name, JSON.stringify(e.primary), JSON.stringify(e.secondary), s, parseInt(e.reps) || 10, weight);
        }
      }
    });

    const addWater = db.prepare("INSERT INTO water_logs (client_id, date, ml) VALUES (?,?,?)");
    const addMeal = db.prepare("INSERT INTO meals (client_id, date, time, name, kcal, protein, carbs, fat) VALUES (?,?,?,?,?,?,?,?)");
    const addWeight = db.prepare("INSERT OR REPLACE INTO weight_logs (client_id, date, kg) VALUES (?,?,?)");
    for (let d = 13; d >= 0; d--) {
      const glasses = d === 0 ? 4 : 5 + ((d * 3) % 4);
      for (let k = 0; k < glasses; k++) addWater.run(id, ago(d), k === 0 ? 500 : 330);
      const meals = MEALS[d % 3].slice(0, d === 0 ? 2 : undefined);
      for (const [t, name, kcal, p, c, f] of meals) addMeal.run(id, ago(d), t, name, kcal + ((d * 37) % 80), p, c, f);
      if (d % 3 === 1 || d === 0) addWeight.run(id, ago(d), Math.round((66.9 - (13 - d) * 0.11) * 10) / 10);
    }
  })();
  return { id, token };
}
