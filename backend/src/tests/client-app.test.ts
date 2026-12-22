import { describe, it, expect, beforeEach } from "vitest";
import Fastify from "fastify";
import Database from "better-sqlite3";
import { resetDb, migrateClientApp } from "../db";
import { asAdmin } from "./helpers";
import { coachRoutes } from "../routes/coach";
import { meRoutes } from "../routes/me";

function buildApp() {
  const app = asAdmin(Fastify());
  app.register(coachRoutes);
  app.register(meRoutes);
  return app;
}

let db: Database.Database;

beforeEach(() => {
  db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(`CREATE TABLE clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, notes TEXT DEFAULT '',
    goals TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`);
  migrateClientApp(db);
  db.prepare("INSERT INTO clients (name, goals) VALUES ('Ola', 'Silne pośladki'), ('Kasia', '')").run();
  resetDb(db);
});

const plan = {
  days: [
    {
      name: "Dzień A — Pośladki",
      focus: "dół ciała",
      exercises: [
        { name: "Hip thrust", primary: ["gluteal"], secondary: ["hamstring", "bogus"], sets: 4, reps: "10", weight: "40 kg", rest_sec: 90 },
        { name: "Plank", primary: ["abs"], secondary: [], sets: 3, reps: "40 s" },
      ],
    },
    { name: "Dzień B — Góra", exercises: [{ name: "Wiosłowanie hantlem", primary: ["upper-back"], secondary: ["biceps"] }] },
  ],
};

async function setup() {
  const app = buildApp();
  const put = await app.inject({ method: "PUT", url: "/api/coach/clients/1/plan", payload: plan });
  expect(put.statusCode).toBe(200);
  const { token } = (await app.inject({ method: "POST", url: "/api/coach/clients/1/access" })).json();
  return { app, h: { "x-client-token": token } };
}

describe("coach", () => {
  it("saves a plan, dropping unknown muscles and clamping values", async () => {
    const { app } = await setup();
    const { plan: saved } = (await app.inject({ method: "GET", url: "/api/coach/clients/1" })).json();
    expect(saved).toHaveLength(2);
    expect(saved[0].exercises[0]).toMatchObject({ name: "Hip thrust", primary: ["gluteal"], secondary: ["hamstring"], sets: 4, rest_sec: 90 });
    expect(saved[1].exercises[0].sets).toBe(3); // default
  });

  it("rejects a plan day without a name", async () => {
    const res = await buildApp().inject({ method: "PUT", url: "/api/coach/clients/1/plan", payload: { days: [{ name: "" }] } });
    expect(res.statusCode).toBe(400);
  });

  it("needs a trainer login, and serves the exercise library", async () => {
    const open = Fastify();
    open.register(coachRoutes);
    expect((await open.inject({ method: "GET", url: "/api/coach/clients" })).statusCode).toBe(401);
    const app = buildApp();
    expect((await app.inject({ method: "GET", url: "/api/coach/clients" })).statusCode).toBe(200);
    const lib = await app.inject({ method: "GET", url: "/api/exercises" });
    expect(lib.statusCode).toBe(200);
    expect(lib.json().exercises.length).toBeGreaterThan(40);
  });

  it("updates nutrition goals", async () => {
    const res = await buildApp().inject({
      method: "PUT", url: "/api/coach/clients/1/goals",
      payload: { water_goal_ml: 2500, kcal_goal: 1900, protein_goal: 110 },
    });
    expect(res.json()).toMatchObject({ water_goal_ml: 2500, kcal_goal: 1900, protein_goal: 110 });
  });
});

describe("client app", () => {
  it("rejects missing or revoked tokens", async () => {
    const { app, h } = await setup();
    expect((await app.inject({ method: "GET", url: "/api/me" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/api/me", headers: h })).statusCode).toBe(200);
    await app.inject({ method: "DELETE", url: "/api/coach/clients/1/access" });
    expect((await app.inject({ method: "GET", url: "/api/me", headers: h })).statusCode).toBe(401);
  });

  it("returns the client's plan and targets", async () => {
    const { app, h } = await setup();
    const me = (await app.inject({ method: "GET", url: "/api/me", headers: h })).json();
    expect(me.name).toBe("Ola");
    expect(me.targets.water_ml).toBe(2000);
    expect(me.plan[0].exercises).toHaveLength(2);
  });

  it("logs a workout and turns it into muscle stats and last-set prefill", async () => {
    const { app, h } = await setup();
    const sets = [0, 1, 2].map((i) => ({
      exercise_name: "Hip thrust", primary: ["gluteal"], secondary: ["hamstring"], set_index: i, reps: 10, weight: 40,
    }));
    sets.push({ exercise_name: "Plank", primary: ["abs"], secondary: [], set_index: 0, reps: 1, weight: 0 });
    const res = await app.inject({
      method: "POST", url: "/api/me/workouts", headers: h,
      payload: { date: "2026-12-20", day_name: "Dzień A — Pośladki", duration_sec: 1800, feeling: 4, sets },
    });
    expect(res.statusCode).toBe(201);

    const stats = (await app.inject({ method: "GET", url: "/api/me/stats?to=2026-12-22&days=7", headers: h })).json();
    expect(stats.muscles).toEqual({ gluteal: 3, hamstring: 1.5, abs: 1 });
    expect(stats.workouts[0]).toMatchObject({ sets: 4, volume: 1200, feeling: 4 });

    const records = (await app.inject({ method: "GET", url: "/api/me/records", headers: h })).json();
    expect(records).toEqual({ "Hip thrust": 40 }); // Plank has no weight → no record

    const last = (await app.inject({ method: "GET", url: "/api/me/last-sets", headers: h })).json();
    expect(last["Hip thrust"][2]).toEqual({ reps: 10, weight: 40 });

    // outside the range → not counted
    const older = (await app.inject({ method: "GET", url: "/api/me/stats?to=2026-12-19&days=7", headers: h })).json();
    expect(older.muscles).toEqual({});
  });

  it("rejects a workout with no sets", async () => {
    const { app, h } = await setup();
    const res = await app.inject({ method: "POST", url: "/api/me/workouts", headers: h, payload: { date: "2026-12-20", day_name: "A", sets: [] } });
    expect(res.statusCode).toBe(400);
  });

  it("tracks water, meals and weight per day and computes a streak", async () => {
    const { app, h } = await setup();
    for (const date of ["2026-12-20", "2026-12-21", "2026-12-22"]) {
      await app.inject({ method: "POST", url: "/api/me/water", headers: h, payload: { date, ml: 250 } });
    }
    const w = await app.inject({ method: "POST", url: "/api/me/water", headers: h, payload: { date: "2026-12-22", ml: 500 } });
    await app.inject({ method: "POST", url: "/api/me/meals", headers: h, payload: { date: "2026-12-22", time: "08:30", name: "Owsianka", kcal: 420, protein: 18, carbs: 60, fat: 10 } });
    await app.inject({ method: "PUT", url: "/api/me/weight", headers: h, payload: { date: "2026-12-22", kg: 64.37 } });

    const day = (await app.inject({ method: "GET", url: "/api/me/day?date=2026-12-22", headers: h })).json();
    expect(day.water.map((x: { ml: number }) => x.ml)).toEqual([250, 500]);
    expect(day.meals[0]).toMatchObject({ name: "Owsianka", kcal: 420, time: "08:30" });
    expect(day.weight).toBe(64.4);

    const stats = (await app.inject({ method: "GET", url: "/api/me/stats?to=2026-12-22&days=7", headers: h })).json();
    expect(stats.water["2026-12-22"]).toBe(750);
    expect(stats.nutrition["2026-12-22"].kcal).toBe(420);
    expect(stats.streak).toBe(3);
    expect(stats.weight).toEqual([{ date: "2026-12-22", kg: 64.4 }]);

    // undo last glass
    const del = await app.inject({ method: "DELETE", url: `/api/me/water/${w.json().id}`, headers: h });
    expect(del.statusCode).toBe(204);
  });

  it("never lets one client touch another client's data", async () => {
    const { app, h } = await setup();
    const { token: t2 } = (await app.inject({ method: "POST", url: "/api/coach/clients/2/access" })).json();
    const meal = await app.inject({ method: "POST", url: "/api/me/meals", headers: h, payload: { date: "2026-12-22", name: "Jajka" } });
    const res = await app.inject({ method: "DELETE", url: `/api/me/meals/${meal.json().id}`, headers: { "x-client-token": t2 } });
    expect(res.statusCode).toBe(404);
    const kasia = (await app.inject({ method: "GET", url: "/api/me/day?date=2026-12-22", headers: { "x-client-token": t2 } })).json();
    expect(kasia.meals).toEqual([]);
  });

  it("validates input", async () => {
    const { app, h } = await setup();
    expect((await app.inject({ method: "POST", url: "/api/me/water", headers: h, payload: { date: "22-12-2026", ml: 250 } })).statusCode).toBe(400);
    expect((await app.inject({ method: "POST", url: "/api/me/water", headers: h, payload: { date: "2026-12-22", ml: 99999 } })).statusCode).toBe(400);
    expect((await app.inject({ method: "PUT", url: "/api/me/weight", headers: h, payload: { date: "2026-12-22", kg: 5 } })).statusCode).toBe(400);
    expect((await app.inject({ method: "POST", url: "/api/me/meals", headers: h, payload: { date: "2026-12-22", name: "x", kcal: -5 } })).statusCode).toBe(400);
  });
});

describe("manifest", () => {
  it("embeds a valid token in start_url and ignores junk", async () => {
    const app = buildApp();
    const ok = (await app.inject({ method: "GET", url: "/app.webmanifest?k=abcdefghijklmnop1234" })).json();
    expect(ok.start_url).toBe("/app?k=abcdefghijklmnop1234");
    const bad = (await app.inject({ method: "GET", url: "/app.webmanifest?k=%3Cscript%3E" })).json();
    expect(bad.start_url).toBe("/app");
  });
});

describe("demo client", () => {
  it("creates a client with plan, history and a working app link", async () => {
    const app = buildApp();
    const { id, token } = (await app.inject({ method: "POST", url: "/api/coach/demo" })).json();
    expect(id).toBeGreaterThan(0);
    const me = (await app.inject({ method: "GET", url: "/api/me", headers: { "x-client-token": token } })).json();
    expect(me.plan).toHaveLength(3);
    const stats = (await app.inject({ method: "GET", url: `/api/me/stats?days=14&to=${new Date().toISOString().slice(0, 10)}`, headers: { "x-client-token": token } })).json();
    expect(stats.workouts.length).toBe(7);
    expect(Object.keys(stats.muscles).length).toBeGreaterThan(8);
    expect(stats.weight.length).toBeGreaterThan(3);
  });
});

describe("demo link", () => {
  it("reuses one fresh demo client for /app without a personal link", async () => {
    const app = buildApp();
    const a = (await app.inject({ method: "GET", url: "/api/demo" })).json().token;
    const b = (await app.inject({ method: "GET", url: "/api/demo" })).json().token;
    expect(a).toBe(b);
    const me = await app.inject({ method: "GET", url: "/api/me", headers: { "x-client-token": a } });
    expect(me.json().name).toBe("Ola Demo");
  });
});
