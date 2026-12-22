import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Fastify from "fastify";
import Database from "better-sqlite3";
import { AUTH_SQL, migrateClientApp, resetDb } from "../db";
import { adminGuard, authRoutes, needsAdmin, prepareFirstAdmin, resetAuthLimits } from "../auth";
import { meRoutes } from "../routes/me";
import { coachRoutes } from "../routes/coach";
import { DEMO_NOTE } from "../demo";

function buildApp() {
  const app = Fastify();
  adminGuard(app);
  app.register(authRoutes);
  app.register(meRoutes);
  app.register(coachRoutes);
  app.get("/clients", async () => []); // stands in for an older panel route
  return app;
}

const cookieOf = (res: { headers: Record<string, unknown> }) => String(res.headers["set-cookie"]).split(";")[0];
const quiet = () => {};

beforeEach(() => {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(`CREATE TABLE clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, notes TEXT DEFAULT '',
    goals TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`);
  migrateClientApp(db);
  db.exec(AUTH_SQL);
  db.prepare("INSERT INTO clients (name, access_token) VALUES ('Ola', 'ola-token-0123456789abcdef')").run();
  db.prepare("INSERT INTO clients (name, access_token, notes) VALUES ('Ola Demo', 'demo-token-0123456789abcdef', ?)").run(DEMO_NOTE);
  resetDb(db);
  resetAuthLimits();
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
});
afterEach(() => {
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
});

async function createTrainer(app: ReturnType<typeof buildApp>) {
  const code = prepareFirstAdmin(quiet)!;
  const res = await app.inject({ method: "POST", url: "/api/auth/setup", payload: { code, email: "Trenerka@Example.com", password: "dobrehaslo1", name: "Ania" } });
  expect(res.statusCode).toBe(200);
  return cookieOf(res);
}

describe("trainer account", () => {
  it("is created once, only with the code from the server log", async () => {
    const app = buildApp();
    expect((await app.inject({ method: "GET", url: "/api/auth/status" })).json()).toEqual({ admin: null, setupNeeded: true });
    const code = prepareFirstAdmin(quiet)!;
    expect(code).toMatch(/^[0-9A-F]{5}-[0-9A-F]{5}$/);
    const wrong = await app.inject({ method: "POST", url: "/api/auth/setup", payload: { code: "AAAAA-BBBBB", email: "a@b.pl", password: "dobrehaslo1" } });
    expect(wrong.statusCode).toBe(403);
    const short = await app.inject({ method: "POST", url: "/api/auth/setup", payload: { code, email: "a@b.pl", password: "krotkie" } });
    expect(short.statusCode).toBe(400);

    const cookie = await createTrainer(app);
    const status = (await app.inject({ method: "GET", url: "/api/auth/status", headers: { cookie } })).json();
    expect(status).toMatchObject({ admin: { email: "trenerka@example.com", name: "Ania" }, setupNeeded: false });
    const again = await app.inject({ method: "POST", url: "/api/auth/setup", payload: { code, email: "x@y.pl", password: "dobrehaslo1" } });
    expect(again.statusCode).toBe(409);
    expect(prepareFirstAdmin(quiet)).toBeNull();
  });

  it("can be created from ADMIN_EMAIL and ADMIN_PASSWORD", async () => {
    process.env.ADMIN_EMAIL = "studio@example.com";
    process.env.ADMIN_PASSWORD = "haslozenv1";
    expect(prepareFirstAdmin(quiet)).toBeNull();
    const res = await buildApp().inject({ method: "POST", url: "/api/auth/login", payload: { email: "studio@example.com", password: "haslozenv1" } });
    expect(res.statusCode).toBe(200);
  });

  it("logs in with e-mail and password and out again", async () => {
    const app = buildApp();
    await createTrainer(app);
    const bad = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "trenerka@example.com", password: "zlehaslo99" } });
    expect(bad.statusCode).toBe(401);
    const ok = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "TRENERKA@example.com", password: "dobrehaslo1" } });
    expect(ok.statusCode).toBe(200);
    expect(String(ok.headers["set-cookie"])).toMatch(/HttpOnly; SameSite=Lax/);
    const cookie = cookieOf(ok);
    expect((await app.inject({ method: "GET", url: "/clients", headers: { cookie } })).statusCode).toBe(200);
    await app.inject({ method: "POST", url: "/api/auth/logout", headers: { cookie } });
    expect((await app.inject({ method: "GET", url: "/clients", headers: { cookie } })).statusCode).toBe(401);
  });

  it("stops guessing after 10 wrong passwords", async () => {
    const app = buildApp();
    await createTrainer(app);
    const codes: number[] = [];
    for (let i = 0; i < 11; i++)
      codes.push((await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "trenerka@example.com", password: `zle${i}haslo` } })).statusCode);
    expect(codes.slice(0, 10).every((c) => c === 401)).toBe(true);
    expect(codes[10]).toBe(429);
  });

  it("changes the password and signs other devices out", async () => {
    const app = buildApp();
    const first = await createTrainer(app);
    const second = cookieOf(await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "trenerka@example.com", password: "dobrehaslo1" } }));
    const wrong = await app.inject({ method: "POST", url: "/api/auth/password", headers: { cookie: first }, payload: { current: "nie", next: "nowehaslo22" } });
    expect(wrong.statusCode).toBe(400);
    const ok = await app.inject({ method: "POST", url: "/api/auth/password", headers: { cookie: first }, payload: { current: "dobrehaslo1", next: "nowehaslo22" } });
    expect(ok.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/clients", headers: { cookie: first } })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/clients", headers: { cookie: second } })).statusCode).toBe(401);
  });
});

describe("panel guard", () => {
  it("closes panel routes and leaves the public ones open", () => {
    for (const [m, u] of [["GET", "/api/leads"], ["GET", "/clients"], ["POST", "/sessions"], ["PUT", "/api/site"], ["POST", "/ai/suggest-group"], ["GET", "/api/coach/clients?x=1"], ["DELETE", "/registrations/3"]])
      expect(needsAdmin(m, u), `${m} ${u}`).toBe(true);
    for (const [m, u] of [["GET", "/api/site"], ["POST", "/api/leads"], ["GET", "/api/demo"], ["GET", "/api/me/day?date=2026-12-22"], ["POST", "/api/auth/login"], ["POST", "/api/client-auth/login"], ["GET", "/panel"], ["GET", "/"], ["OPTIONS", "/api/leads"], ["GET", "/assets/x.js"]])
      expect(needsAdmin(m, u), `${m} ${u}`).toBe(false);
  });

  it("refuses the older panel routes without a session", async () => {
    expect((await buildApp().inject({ method: "GET", url: "/clients" })).statusCode).toBe(401);
  });
});

describe("client login", () => {
  const h = { "x-client-token": "ola-token-0123456789abcdef" };

  it("lets a client set an e-mail and password, then log in with them", async () => {
    const app = buildApp();
    expect((await app.inject({ method: "GET", url: "/api/me", headers: h })).json()).toMatchObject({ has_login: false, email: null, is_demo: false });
    const bad = await app.inject({ method: "POST", url: "/api/me/account", headers: h, payload: { email: "ola@", password: "dobrehaslo1" } });
    expect(bad.statusCode).toBe(400);
    const set = await app.inject({ method: "POST", url: "/api/me/account", headers: h, payload: { email: "Ola@Example.com", password: "dobrehaslo1" } });
    expect(set.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/me", headers: h })).json()).toMatchObject({ has_login: true, email: "ola@example.com" });

    const wrong = await app.inject({ method: "POST", url: "/api/client-auth/login", payload: { email: "ola@example.com", password: "zlehaslo1" } });
    expect(wrong.statusCode).toBe(401);
    const login = await app.inject({ method: "POST", url: "/api/client-auth/login", payload: { email: "ola@example.com", password: "dobrehaslo1" } });
    expect(login.json()).toEqual({ token: "ola-token-0123456789abcdef" });
  });

  it("keeps e-mails unique and the demo account without a login", async () => {
    const app = buildApp();
    await app.inject({ method: "POST", url: "/api/me/account", headers: h, payload: { email: "ola@example.com", password: "dobrehaslo1" } });
    const demo = { "x-client-token": "demo-token-0123456789abcdef" };
    expect((await app.inject({ method: "GET", url: "/api/me", headers: demo })).json().is_demo).toBe(true);
    const r = await app.inject({ method: "POST", url: "/api/me/account", headers: demo, payload: { email: "ola@example.com", password: "dobrehaslo1" } });
    expect(r.statusCode).toBe(403);
  });

  it("refuses login when the trainer turned the app off", async () => {
    const app = buildApp();
    await app.inject({ method: "POST", url: "/api/me/account", headers: h, payload: { email: "ola@example.com", password: "dobrehaslo1" } });
    resetAuthLimits();
    const db = (await import("../db")).getDb();
    db.prepare("UPDATE clients SET access_token=NULL WHERE id=1").run();
    const res = await app.inject({ method: "POST", url: "/api/client-auth/login", payload: { email: "ola@example.com", password: "dobrehaslo1" } });
    expect(res.statusCode).toBe(403);
  });
});
