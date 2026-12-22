import { FastifyInstance } from "fastify";
import { getDb } from "../db";
import { requireAdmin } from "../auth";

// Content of the landing page that can be edited from the panel.
export interface SiteSettings {
  prices: { plan: string; online: string; personal: string; group: string };
  email: string;
  instagram: string;
  facebook: string;
  hours: string;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  prices: { plan: "", online: "", personal: "", group: "" },
  email: "",
  instagram: "",
  facebook: "",
  hours: "",
};

const KEY = "site";

export function readSettings(): SiteSettings {
  const row = getDb().prepare("SELECT value FROM site_settings WHERE key=?").get(KEY) as
    | { value: string }
    | undefined;
  if (!row) return structuredClone(DEFAULT_SETTINGS);
  const saved = JSON.parse(row.value) as Partial<SiteSettings>;
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    prices: { ...DEFAULT_SETTINGS.prices, ...(saved.prices ?? {}) },
  };
}

type Result = { ok: true; value: SiteSettings } | { ok: false; error: string };

function text(v: unknown, max: number, label: string): string | { error: string } {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") return { error: `${label}: nieprawidłowa wartość.` };
  const t = v.trim();
  if (t.length > max) return { error: `${label}: maksymalnie ${max} znaków.` };
  return t;
}

export function validateSettings(body: unknown): Result {
  const b = (body ?? {}) as Record<string, unknown>;
  const p = (b.prices ?? {}) as Record<string, unknown>;

  const fields: [string, unknown, number, string][] = [
    ["plan", p.plan, 60, "Cena planu online"],
    ["online", p.online, 60, "Cena prowadzenia online"],
    ["personal", p.personal, 60, "Cena treningu personalnego"],
    ["group", p.group, 60, "Cena zajęć grupowych"],
    ["email", b.email, 150, "E-mail"],
    ["instagram", b.instagram, 300, "Instagram"],
    ["facebook", b.facebook, 300, "Facebook"],
    ["hours", b.hours, 200, "Godziny otwarcia"],
  ];
  const out: Record<string, string> = {};
  for (const [k, v, max, label] of fields) {
    const r = text(v, max, label);
    if (typeof r !== "string") return { ok: false, error: r.error };
    out[k] = r;
  }

  if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))
    return { ok: false, error: "E-mail: nieprawidłowy adres." };
  for (const k of ["instagram", "facebook"] as const) {
    if (out[k] && !/^https:\/\/[^\s]+$/.test(out[k]))
      return { ok: false, error: `${k === "instagram" ? "Instagram" : "Facebook"}: podaj pełny link zaczynający się od https://` };
  }

  return {
    ok: true,
    value: {
      prices: { plan: out.plan, online: out.online, personal: out.personal, group: out.group },
      email: out.email,
      instagram: out.instagram,
      facebook: out.facebook,
      hours: out.hours,
    },
  };
}

export async function siteRoutes(app: FastifyInstance) {
  // Public: landing page reads editable content
  app.get("/api/site", async (_req, reply) => {
    reply.header("Cache-Control", "no-cache");
    return readSettings();
  });

  // Admin: save editable content
  app.put("/api/site", async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const res = validateSettings(req.body);
    if (!res.ok) return reply.status(400).send({ error: res.error });
    getDb()
      .prepare(
        `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`
      )
      .run(KEY, JSON.stringify(res.value));
    return res.value;
  });
}
