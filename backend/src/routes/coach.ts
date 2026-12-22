import { randomBytes } from "crypto";
import { FastifyInstance } from "fastify";
import { getDb } from "../db";
import { requireAdmin } from "../auth";
import { EXERCISES, MUSCLE_LABELS } from "../exercises";
import { demoToken } from "../demo";
import { addDays, computeStats, DATE_RE, getPlan, savePlan, validatePlan, type ClientRow } from "../clientData";

// Trainer-side endpoints for the client app: plans, goals, access links, activity.
export async function coachRoutes(app: FastifyInstance) {
  // Token of the demo client, so /app without a personal link shows the app with data.
  app.get("/api/demo", async () => ({ token: demoToken() }));

  app.get("/api/exercises", async () => ({ exercises: EXERCISES, muscles: MUSCLE_LABELS }));

  app.addHook("preHandler", async (req, reply) => {
    if (req.url.startsWith("/api/coach/") && !requireAdmin(req, reply)) return reply;
  });

  const findClient = (id: string) =>
    getDb()
      .prepare("SELECT id, name, goals, access_token, water_goal_ml, kcal_goal, protein_goal FROM clients WHERE id=?")
      .get(Number(id)) as ClientRow | undefined;

  app.get("/api/coach/clients", async () =>
    getDb()
      .prepare(
        `SELECT c.id, c.name, c.access_token IS NOT NULL AS has_access,
                (SELECT MAX(date) FROM workout_logs w WHERE w.client_id=c.id) AS last_workout,
                (SELECT COUNT(*) FROM plan_days d WHERE d.client_id=c.id) AS plan_days
         FROM clients c ORDER BY c.name`
      )
      .all()
  );

  app.get<{ Params: { id: string } }>("/api/coach/clients/:id", async (req, reply) => {
    const c = findClient(req.params.id);
    if (!c) return reply.status(404).send({ error: "not found" });
    return { client: c, plan: getPlan(c.id) };
  });

  app.put<{ Params: { id: string } }>("/api/coach/clients/:id/plan", async (req, reply) => {
    const c = findClient(req.params.id);
    if (!c) return reply.status(404).send({ error: "not found" });
    const res = validatePlan(req.body);
    if (!res.ok) return reply.status(400).send({ error: res.error });
    savePlan(c.id, res.value);
    return { plan: getPlan(c.id) };
  });

  app.put<{ Params: { id: string }; Body: Record<string, unknown> }>(
    "/api/coach/clients/:id/goals",
    async (req, reply) => {
      const c = findClient(req.params.id);
      if (!c) return reply.status(404).send({ error: "not found" });
      const num = (v: unknown, max: number) => {
        const x = Number(v);
        return Number.isFinite(x) && x >= 0 ? Math.min(max, Math.round(x)) : null;
      };
      const water = num(req.body?.water_goal_ml, 10000);
      const kcal = num(req.body?.kcal_goal, 10000);
      const protein = num(req.body?.protein_goal, 1000);
      if (water === null || kcal === null || protein === null)
        return reply.status(400).send({ error: "Cele muszą być liczbami ≥ 0." });
      getDb()
        .prepare("UPDATE clients SET water_goal_ml=?, kcal_goal=?, protein_goal=? WHERE id=?")
        .run(water, kcal, protein, c.id);
      return findClient(req.params.id);
    }
  );

  // One click demo client with a plan and two weeks of history.
  app.post("/api/coach/demo", async (_req, reply) => {
    // Reuse the same demo client that /app shows, so there is only ever one.
    const token = demoToken();
    const row = getDb().prepare("SELECT id FROM clients WHERE access_token=?").get(token) as { id: number };
    return reply.status(201).send({ id: row.id, token });
  });

  // Generate (or regenerate, revoking the old one) the client's personal app link.
  app.post<{ Params: { id: string } }>("/api/coach/clients/:id/access", async (req, reply) => {
    const c = findClient(req.params.id);
    if (!c) return reply.status(404).send({ error: "not found" });
    const token = randomBytes(18).toString("base64url");
    getDb().prepare("UPDATE clients SET access_token=? WHERE id=?").run(token, c.id);
    return { token };
  });

  app.delete<{ Params: { id: string } }>("/api/coach/clients/:id/access", async (req, reply) => {
    const c = findClient(req.params.id);
    if (!c) return reply.status(404).send({ error: "not found" });
    getDb().prepare("UPDATE clients SET access_token=NULL WHERE id=?").run(c.id);
    return reply.status(204).send();
  });

  app.get<{ Params: { id: string }; Querystring: { to?: string; days?: string } }>(
    "/api/coach/clients/:id/stats",
    async (req, reply) => {
      const c = findClient(req.params.id);
      if (!c) return reply.status(404).send({ error: "not found" });
      const to = req.query.to && DATE_RE.test(req.query.to) ? req.query.to : new Date().toISOString().slice(0, 10);
      const days = Math.min(365, Math.max(1, Number(req.query.days) || 7));
      return computeStats(c.id, addDays(to, -(days - 1)), to);
    }
  );
}
