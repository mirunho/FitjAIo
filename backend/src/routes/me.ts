import { FastifyInstance } from "fastify";
import { getDb } from "../db";
import { DEMO_NOTE } from "../demo";
import { hashPassword, normalEmail, passwordProblem } from "../passwords";
import { isMuscle } from "../exercises";
import { addDays, computeStats, DATE_RE, getPlan, type ClientRow } from "../clientData";

declare module "fastify" {
  interface FastifyRequest {
    client?: ClientRow;
  }
}

const num = (v: unknown, min: number, max: number): number | null => {
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) && x >= min && x <= max ? x : null;
};
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function dateParam(v: unknown): string | null {
  return typeof v === "string" && DATE_RE.test(v) ? v : null;
}

// Client-facing API. Each client authenticates with their personal link token (x-client-token).
export async function meRoutes(app: FastifyInstance) {
  // PWA manifest. start_url carries the client's link token, because an app added to
  // the iPhone home screen gets its own storage and would otherwise lose the login.
  app.get<{ Querystring: { k?: string } }>("/app.webmanifest", async (req, reply) => {
    const k = typeof req.query.k === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(req.query.k) ? req.query.k : "";
    reply.header("Content-Type", "application/manifest+json").header("Cache-Control", "no-store");
    return {
      name: "FitDomek — mój trening",
      short_name: "FitDomek",
      start_url: k ? `/app?k=${k}` : "/app",
      scope: "/app",
      display: "standalone",
      background_color: "#0b0910",
      theme_color: "#0b0910",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
      ],
    };
  });

  app.addHook("preHandler", async (req, reply) => {
    if (!req.url.startsWith("/api/me")) return;
    const token = req.headers["x-client-token"];
    if (typeof token !== "string" || token.length < 16)
      return reply.status(401).send({ error: "Brak dostępu. Otwórz link od trenerki." });
    const client = getDb()
      .prepare("SELECT id, name, goals, access_token, water_goal_ml, kcal_goal, protein_goal FROM clients WHERE access_token=?")
      .get(token) as ClientRow | undefined;
    if (!client) return reply.status(401).send({ error: "Link wygasł lub jest nieprawidłowy. Poproś trenerkę o nowy." });
    req.client = client;
  });

  app.get("/api/me", async (req) => {
    const c = req.client!;
    const acc = getDb().prepare("SELECT email, password_hash IS NOT NULL AS has_login, notes = ? AS is_demo FROM clients WHERE id=?")
      .get(DEMO_NOTE, c.id) as { email: string | null; has_login: number; is_demo: number };
    return {
      email: acc.email,
      has_login: !!acc.has_login,
      is_demo: !!acc.is_demo,
      name: c.name,
      goals: c.goals,
      targets: { water_ml: c.water_goal_ml, kcal: c.kcal_goal, protein: c.protein_goal },
      plan: getPlan(c.id),
    };
  });

  // The client sets (or changes) the e-mail and password she logs in with.
  app.post("/api/me/account", async (req, reply) => {
    const c = req.client!;
    const db = getDb();
    const demo = db.prepare("SELECT 1 FROM clients WHERE id=? AND notes=?").get(c.id, DEMO_NOTE);
    if (demo) return reply.status(403).send({ error: "Na koncie demo nie ustawisz logowania." });
    const b = (req.body ?? {}) as Record<string, unknown>;
    const email = normalEmail(b.email);
    if (!email) return reply.status(400).send({ error: "Podaj prawidłowy e-mail." });
    const problem = passwordProblem(b.password);
    if (problem) return reply.status(400).send({ error: problem });
    const taken = db.prepare("SELECT 1 FROM clients WHERE email=? AND id<>?").get(email, c.id);
    if (taken) return reply.status(409).send({ error: "Ten e-mail jest już używany przez inne konto." });
    db.prepare("UPDATE clients SET email=?, password_hash=? WHERE id=?").run(email, hashPassword(b.password as string), c.id);
    return { ok: true, email };
  });

  app.get<{ Querystring: { date?: string } }>("/api/me/day", async (req, reply) => {
    const date = dateParam(req.query.date);
    if (!date) return reply.status(400).send({ error: "date required (YYYY-MM-DD)" });
    const db = getDb();
    const id = req.client!.id;
    return {
      date,
      water: db.prepare("SELECT id, ml, created_at FROM water_logs WHERE client_id=? AND date=? ORDER BY id").all(id, date),
      meals: db.prepare("SELECT id, time, name, kcal, protein, carbs, fat FROM meals WHERE client_id=? AND date=? ORDER BY time, id").all(id, date),
      workouts: db.prepare("SELECT id, day_name, duration_sec, feeling FROM workout_logs WHERE client_id=? AND date=? ORDER BY id").all(id, date),
      weight: (db.prepare("SELECT kg FROM weight_logs WHERE client_id=? AND date=?").get(id, date) as { kg: number } | undefined)?.kg ?? null,
    };
  });

  app.get<{ Querystring: { to?: string; days?: string } }>("/api/me/stats", async (req, reply) => {
    const to = dateParam(req.query.to);
    if (!to) return reply.status(400).send({ error: "to required (YYYY-MM-DD)" });
    const days = Math.min(365, Math.max(1, Number(req.query.days) || 7));
    return computeStats(req.client!.id, addDays(to, -(days - 1)), to);
  });

  app.post<{ Body: Record<string, unknown> }>("/api/me/workouts", async (req, reply) => {
    const b = req.body ?? {};
    const date = dateParam(b.date);
    const dayName = str(b.day_name, 80);
    if (!date || !dayName) return reply.status(400).send({ error: "date and day_name required" });
    const sets = Array.isArray(b.sets) ? (b.sets as Record<string, unknown>[]) : [];
    if (sets.length === 0) return reply.status(400).send({ error: "Odhacz przynajmniej jedną serię." });
    if (sets.length > 300) return reply.status(400).send({ error: "too many sets" });

    const clean: { name: string; reps: number; weight: number; idx: number; pm: string[]; sm: string[] }[] = [];
    for (const s of sets) {
      const name = str(s.exercise_name, 120);
      const reps = num(s.reps ?? 0, 0, 1000);
      const weight = num(s.weight ?? 0, 0, 1000);
      const idx = num(s.set_index ?? 0, 0, 50);
      if (!name || reps === null || weight === null || idx === null)
        return reply.status(400).send({ error: "Nieprawidłowe dane serii." });
      const pm = Array.isArray(s.primary) ? s.primary.filter(isMuscle) : [];
      const sm = Array.isArray(s.secondary) ? s.secondary.filter(isMuscle) : [];
      clean.push({ name, reps: Math.round(reps), weight, idx: Math.round(idx), pm, sm });
    }

    const db = getDb();
    const id = db.transaction(() => {
      const wid = db
        .prepare("INSERT INTO workout_logs (client_id, day_name, date, duration_sec, feeling, notes) VALUES (?, ?, ?, ?, ?, ?)")
        .run(req.client!.id, dayName, date, num(b.duration_sec, 0, 86400) ?? 0, num(b.feeling, 0, 5) ?? 0, str(b.notes, 1000))
        .lastInsertRowid;
      const ins = db.prepare(
        `INSERT INTO set_logs (workout_id, exercise_name, primary_muscles, secondary_muscles, set_index, reps, weight)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const s of clean) ins.run(wid, s.name, JSON.stringify(s.pm), JSON.stringify(s.sm), s.idx, s.reps, s.weight);
      return wid;
    })();
    return reply.status(201).send({ id });
  });

  // Last logged reps/weight per exercise, used to prefill the next workout.
  app.get("/api/me/last-sets", async (req) => {
    const rows = getDb()
      .prepare(
        `SELECT s.exercise_name, s.set_index, s.reps, s.weight FROM set_logs s
         JOIN workout_logs w ON w.id = s.workout_id
         WHERE w.client_id = ? AND w.id IN (
           SELECT MAX(w2.id) FROM workout_logs w2 JOIN set_logs s2 ON s2.workout_id = w2.id
           WHERE w2.client_id = ? GROUP BY s2.exercise_name
         )`
      )
      .all(req.client!.id, req.client!.id) as { exercise_name: string; set_index: number; reps: number; weight: number }[];
    const out: Record<string, { reps: number; weight: number }[]> = {};
    for (const r of rows) (out[r.exercise_name] ??= [])[r.set_index] = { reps: r.reps, weight: r.weight };
    return out;
  });

  // Personal bests: heaviest weight ever logged per exercise.
  app.get("/api/me/records", async (req) => {
    const rows = getDb()
      .prepare(
        `SELECT s.exercise_name, MAX(s.weight) AS weight FROM set_logs s
         JOIN workout_logs w ON w.id = s.workout_id
         WHERE w.client_id = ? AND s.weight > 0 GROUP BY s.exercise_name`
      )
      .all(req.client!.id) as { exercise_name: string; weight: number }[];
    return Object.fromEntries(rows.map((r) => [r.exercise_name, r.weight]));
  });

  app.post<{ Body: Record<string, unknown> }>("/api/me/water", async (req, reply) => {
    const date = dateParam(req.body?.date);
    const ml = num(req.body?.ml, 1, 3000);
    if (!date || ml === null) return reply.status(400).send({ error: "date and ml (1–3000) required" });
    const r = getDb().prepare("INSERT INTO water_logs (client_id, date, ml) VALUES (?, ?, ?)").run(req.client!.id, date, Math.round(ml));
    return reply.status(201).send({ id: r.lastInsertRowid });
  });

  app.delete<{ Params: { id: string } }>("/api/me/water/:id", async (req, reply) => {
    const r = getDb().prepare("DELETE FROM water_logs WHERE id=? AND client_id=?").run(Number(req.params.id), req.client!.id);
    return reply.status(r.changes ? 204 : 404).send();
  });

  app.post<{ Body: Record<string, unknown> }>("/api/me/meals", async (req, reply) => {
    const b = req.body ?? {};
    const date = dateParam(b.date);
    const name = str(b.name, 120);
    if (!date || !name) return reply.status(400).send({ error: "Podaj nazwę posiłku." });
    const kcal = num(b.kcal ?? 0, 0, 10000);
    const protein = num(b.protein ?? 0, 0, 1000);
    const carbs = num(b.carbs ?? 0, 0, 1000);
    const fat = num(b.fat ?? 0, 0, 1000);
    if ([kcal, protein, carbs, fat].some((x) => x === null))
      return reply.status(400).send({ error: "Nieprawidłowe wartości odżywcze." });
    const time = /^\d{2}:\d{2}$/.test(String(b.time ?? "")) ? String(b.time) : "";
    const r = getDb()
      .prepare("INSERT INTO meals (client_id, date, time, name, kcal, protein, carbs, fat) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(req.client!.id, date, time, name, Math.round(kcal!), protein, carbs, fat);
    return reply.status(201).send({ id: r.lastInsertRowid });
  });

  app.delete<{ Params: { id: string } }>("/api/me/meals/:id", async (req, reply) => {
    const r = getDb().prepare("DELETE FROM meals WHERE id=? AND client_id=?").run(Number(req.params.id), req.client!.id);
    return reply.status(r.changes ? 204 : 404).send();
  });

  app.put<{ Body: Record<string, unknown> }>("/api/me/weight", async (req, reply) => {
    const date = dateParam(req.body?.date);
    const kg = num(req.body?.kg, 20, 400);
    if (!date || kg === null) return reply.status(400).send({ error: "Podaj wagę w kg (20–400)." });
    getDb()
      .prepare("INSERT INTO weight_logs (client_id, date, kg) VALUES (?, ?, ?) ON CONFLICT(client_id, date) DO UPDATE SET kg=excluded.kg")
      .run(req.client!.id, date, Math.round(kg * 10) / 10);
    return { ok: true };
  });
}
