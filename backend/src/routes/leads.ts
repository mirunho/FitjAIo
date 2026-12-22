import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { getDb } from "../db";

export const LEAD_SERVICES = ["online", "personal", "group"] as const;
export const LEAD_STATUSES = ["new", "contacted", "client", "rejected"] as const;

const UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

// Simple in-memory rate limit for the public form: max N submissions per IP per window.
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const hits = new Map<string, number[]>();

export function resetLeadRateLimit() {
  hits.clear();
}

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_MAX;
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

// Lead data is personal data: when ADMIN_TOKEN is set, reading/updating leads requires it.
function requireAdmin(req: FastifyRequest, reply: FastifyReply): boolean {
  const token = process.env.ADMIN_TOKEN;
  if (!token) return true;
  if (req.headers["x-admin-token"] === token) return true;
  reply.status(401).send({ error: "unauthorized" });
  return false;
}

export async function leadRoutes(app: FastifyInstance) {
  // Public: landing page contact form
  app.post<{ Body: Record<string, unknown> }>("/api/leads", async (req, reply) => {
    const body = (req.body ?? {}) as Record<string, unknown>;

    // Honeypot: bots fill the hidden "website" field. Pretend success.
    if (str(body.website, 200)) return reply.status(201).send({ ok: true });

    if (rateLimited(req.ip)) {
      return reply.status(429).send({ error: "Zbyt wiele zgłoszeń. Spróbuj ponownie za kilka minut." });
    }

    const name = str(body.name, 100);
    const phone = str(body.phone, 30);
    const email = str(body.email, 150);
    const service = str(body.service, 20);
    const goal = str(body.goal, 200);
    const message = str(body.message, 2000);

    if (!name) return reply.status(400).send({ error: "Podaj imię." });
    if (!phone && !email) return reply.status(400).send({ error: "Podaj telefon lub e-mail." });
    if (phone && !/^[+\d][\d\s-]{6,}$/.test(phone))
      return reply.status(400).send({ error: "Nieprawidłowy numer telefonu." });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return reply.status(400).send({ error: "Nieprawidłowy adres e-mail." });
    if (!(LEAD_SERVICES as readonly string[]).includes(service))
      return reply.status(400).send({ error: "Wybierz formę treningu." });
    if (body.consent !== true)
      return reply.status(400).send({ error: "Zaznacz zgodę na kontakt." });

    const utm = Object.fromEntries(UTM_FIELDS.map((f) => [f, str(body[f], 200)]));
    const click_id = str(body.click_id, 300);
    const landing_path = str(body.landing_path, 300);

    getDb()
      .prepare(
        `INSERT INTO leads (name, phone, email, service, goal, message,
           utm_source, utm_medium, utm_campaign, utm_content, utm_term, click_id, landing_path)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name, phone, email, service, goal, message,
        utm.utm_source, utm.utm_medium, utm.utm_campaign, utm.utm_content, utm.utm_term,
        click_id, landing_path
      );

    return reply.status(201).send({ ok: true });
  });

  // Admin: list leads, newest first
  app.get("/api/leads", async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    return getDb().prepare("SELECT * FROM leads ORDER BY created_at DESC, id DESC").all();
  });

  // Admin: change lead status
  app.patch<{ Params: { id: string }; Body: { status?: string } }>(
    "/api/leads/:id",
    async (req, reply) => {
      if (!requireAdmin(req, reply)) return;
      const status = req.body?.status ?? "";
      if (!(LEAD_STATUSES as readonly string[]).includes(status))
        return reply.status(400).send({ error: "invalid status" });
      const res = getDb().prepare("UPDATE leads SET status=? WHERE id=?").run(status, Number(req.params.id));
      if (res.changes === 0) return reply.status(404).send({ error: "not found" });
      return { ok: true };
    }
  );

  // Admin: delete lead (e.g. on a GDPR erasure request)
  app.delete<{ Params: { id: string } }>("/api/leads/:id", async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const res = getDb().prepare("DELETE FROM leads WHERE id=?").run(Number(req.params.id));
    if (res.changes === 0) return reply.status(404).send({ error: "not found" });
    return reply.status(204).send();
  });
}
