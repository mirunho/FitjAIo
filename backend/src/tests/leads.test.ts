import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Fastify from "fastify";
import Database from "better-sqlite3";
import { resetDb, LEADS_SQL } from "../db";
import { leadRoutes, resetLeadRateLimit } from "../routes/leads";

function buildApp() {
  const app = Fastify();
  app.register(leadRoutes);
  return app;
}

const valid = {
  name: "Anna",
  phone: "669 910 767",
  service: "online",
  goal: "Redukcja",
  consent: true,
  utm_source: "facebook",
  utm_campaign: "zima",
  click_id: "fbclid:abc",
};

beforeEach(() => {
  const db = new Database(":memory:");
  db.exec(LEADS_SQL);
  resetDb(db);
  resetLeadRateLimit();
  delete process.env.ADMIN_TOKEN;
});

afterEach(() => {
  delete process.env.ADMIN_TOKEN;
});

describe("POST /api/leads", () => {
  it("stores a valid lead with UTM data", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "POST", url: "/api/leads", payload: valid });
    expect(res.statusCode).toBe(201);
    const list = (await app.inject({ method: "GET", url: "/api/leads" })).json();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      name: "Anna", service: "online", status: "new",
      utm_source: "facebook", utm_campaign: "zima", click_id: "fbclid:abc",
    });
  });

  it("accepts email instead of phone", async () => {
    const res = await buildApp().inject({
      method: "POST", url: "/api/leads",
      payload: { ...valid, phone: "", email: "anna@example.com" },
    });
    expect(res.statusCode).toBe(201);
  });

  it.each([
    [{ name: "" }, "imię"],
    [{ phone: "", email: "" }, "telefon lub e-mail"],
    [{ phone: "abc" }, "telefonu"],
    [{ phone: "", email: "nope" }, "e-mail"],
    [{ service: "yoga" }, "formę"],
    [{ consent: false }, "zgodę"],
  ])("rejects invalid input %o", async (override, msg) => {
    const res = await buildApp().inject({
      method: "POST", url: "/api/leads", payload: { ...valid, ...override },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toContain(msg);
  });

  it("silently drops honeypot submissions", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "POST", url: "/api/leads", payload: { ...valid, website: "spam.com" } });
    expect(res.statusCode).toBe(201);
    expect((await app.inject({ method: "GET", url: "/api/leads" })).json()).toHaveLength(0);
  });

  it("rate limits repeated submissions from one IP", async () => {
    const app = buildApp();
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push((await app.inject({ method: "POST", url: "/api/leads", payload: valid })).statusCode);
    }
    expect(codes.slice(0, 5).every((c) => c === 201)).toBe(true);
    expect(codes[5]).toBe(429);
  });
});

describe("admin endpoints", () => {
  it("require ADMIN_TOKEN when it is set", async () => {
    process.env.ADMIN_TOKEN = "secret";
    const app = buildApp();
    expect((await app.inject({ method: "GET", url: "/api/leads" })).statusCode).toBe(401);
    const ok = await app.inject({ method: "GET", url: "/api/leads", headers: { "x-admin-token": "secret" } });
    expect(ok.statusCode).toBe(200);
  });

  it("updates status and deletes a lead", async () => {
    const app = buildApp();
    await app.inject({ method: "POST", url: "/api/leads", payload: valid });
    const [lead] = (await app.inject({ method: "GET", url: "/api/leads" })).json();

    const bad = await app.inject({ method: "PATCH", url: `/api/leads/${lead.id}`, payload: { status: "x" } });
    expect(bad.statusCode).toBe(400);

    const upd = await app.inject({ method: "PATCH", url: `/api/leads/${lead.id}`, payload: { status: "contacted" } });
    expect(upd.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/leads" })).json()[0].status).toBe("contacted");

    expect((await app.inject({ method: "DELETE", url: `/api/leads/${lead.id}` })).statusCode).toBe(204);
    expect((await app.inject({ method: "DELETE", url: `/api/leads/${lead.id}` })).statusCode).toBe(404);
  });
});
