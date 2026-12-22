import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Fastify from "fastify";
import Database from "better-sqlite3";
import { resetDb, SITE_SETTINGS_SQL } from "../db";
import { siteRoutes } from "../routes/site";

function buildApp() {
  const app = Fastify();
  app.register(siteRoutes);
  return app;
}

const ORIGINAL_ENV = process.env.NODE_ENV;

beforeEach(() => {
  const db = new Database(":memory:");
  db.exec(SITE_SETTINGS_SQL);
  resetDb(db);
  delete process.env.ADMIN_TOKEN;
});

afterEach(() => {
  delete process.env.ADMIN_TOKEN;
  process.env.NODE_ENV = ORIGINAL_ENV;
});

const payload = {
  prices: { online: "od 249 zł / mies.", personal: "150 zł / trening", group: "40 zł / wejście" },
  email: "kontakt@fitdomek.pl",
  instagram: "https://instagram.com/fitdomek",
  facebook: "",
  hours: "pn–pt 8:00–21:00",
};

describe("GET /api/site", () => {
  it("returns empty defaults before anything is saved", async () => {
    const res = await buildApp().inject({ method: "GET", url: "/api/site" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      prices: { online: "", personal: "", group: "" },
      email: "", instagram: "", facebook: "", hours: "",
    });
  });
});

describe("PUT /api/site", () => {
  it("saves settings and serves them publicly", async () => {
    const app = buildApp();
    const put = await app.inject({ method: "PUT", url: "/api/site", payload });
    expect(put.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/site" })).json()).toEqual(payload);

    // second save overwrites
    await app.inject({ method: "PUT", url: "/api/site", payload: { ...payload, prices: { online: "199 zł" } } });
    const after = (await app.inject({ method: "GET", url: "/api/site" })).json();
    expect(after.prices).toEqual({ online: "199 zł", personal: "", group: "" });
  });

  it.each([
    [{ email: "zly-adres" }, "E-mail"],
    [{ instagram: "instagram.com/x" }, "Instagram"],
    [{ prices: { online: "x".repeat(61) } }, "Cena online"],
    [{ hours: 5 }, "Godziny"],
  ])("rejects invalid input %o", async (override, msg) => {
    const res = await buildApp().inject({ method: "PUT", url: "/api/site", payload: { ...payload, ...override } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toContain(msg);
  });

  it("requires the admin token when ADMIN_TOKEN is set", async () => {
    process.env.ADMIN_TOKEN = "secret";
    const app = buildApp();
    expect((await app.inject({ method: "PUT", url: "/api/site", payload })).statusCode).toBe(401);
    const ok = await app.inject({ method: "PUT", url: "/api/site", payload, headers: { "x-admin-token": "secret" } });
    expect(ok.statusCode).toBe(200);
  });

  it("refuses edits in production when ADMIN_TOKEN is missing", async () => {
    process.env.NODE_ENV = "production";
    const res = await buildApp().inject({ method: "PUT", url: "/api/site", payload });
    expect(res.statusCode).toBe(503);
  });
});
