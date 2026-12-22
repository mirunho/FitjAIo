import { createHash, randomBytes } from "crypto";
import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { getDb } from "./db";
import { hashPassword, makeLimiter, normalEmail, passwordProblem, verifyPassword } from "./passwords";

// ── Trainer accounts ────────────────────────────────────────────────────────
// The panel logs in with e-mail and password. A session is a random token in an
// httpOnly cookie; the database keeps only its SHA-256, so a leaked database
// does not hand out working sessions.

export interface Admin {
  id: number;
  email: string;
  name: string;
}

const COOKIE = "fd_admin";
const SESSION_DAYS = 30;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

function readCookie(req: FastifyRequest, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function sessionCookie(value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function currentAdmin(req: FastifyRequest): Admin | null {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT a.id, a.email, a.name FROM admin_sessions s JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
    )
    .get(sha256(token)) as Admin | undefined;
  return row ?? null;
}

// Every admin route calls this; the global guard (adminGuard) also covers the
// older panel routes that never called it.
export function requireAdmin(req: FastifyRequest, reply: FastifyReply): boolean {
  if (currentAdmin(req)) return true;
  reply.status(401).send({ error: "Zaloguj się do panelu." });
  return false;
}

function startSession(reply: FastifyReply, adminId: number) {
  const token = randomBytes(32).toString("base64url");
  getDb()
    .prepare(`INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES (?, ?, datetime('now', '+${SESSION_DAYS} days'))`)
    .run(sha256(token), adminId);
  reply.header("Set-Cookie", sessionCookie(token, SESSION_DAYS * 86400));
}

// Routes anyone may call. Everything else under /api, and the older panel routes,
// needs a logged-in trainer.
const OPEN: [string, RegExp][] = [
  ["GET", /^\/api\/site$/],
  ["POST", /^\/api\/leads$/],
  ["GET", /^\/api\/demo$/],
  ["*", /^\/api\/me(\/|$)/], // client app, checked with the client's token in routes/me.ts
  ["*", /^\/api\/auth\//],
  ["*", /^\/api\/client-auth\//],
];
const PANEL_PREFIXES = /^\/(api|sessions|clients|ai|registrations|cancelled-classes)(\/|$)/;

export function needsAdmin(method: string, url: string): boolean {
  const path = url.split("?")[0];
  if (method === "OPTIONS" || !PANEL_PREFIXES.test(path)) return false;
  return !OPEN.some(([m, re]) => (m === "*" || m === method) && re.test(path));
}

export function adminGuard(app: FastifyInstance) {
  app.addHook("onRequest", async (req, reply) => {
    if (needsAdmin(req.method, req.url) && !currentAdmin(req)) {
      return reply.status(401).send({ error: "Zaloguj się do panelu." });
    }
  });
}

// ── First trainer account ───────────────────────────────────────────────────
// With no account yet, the server prints a one-time code in its log (Railway →
// Deployments → Logs). Only someone who can read the log can create the account.
// ADMIN_EMAIL + ADMIN_PASSWORD in the environment create it without the code.
let setupCode: string | null = null;

const adminCount = () => (getDb().prepare("SELECT COUNT(*) AS n FROM admins").get() as { n: number }).n;

export function prepareFirstAdmin(log: (msg: string) => void = console.log): string | null {
  if (adminCount() > 0) return (setupCode = null);
  const email = normalEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (email && password && !passwordProblem(password)) {
    getDb().prepare("INSERT INTO admins (email, name, password_hash) VALUES (?, ?, ?)").run(email, "Trenerka", hashPassword(password));
    log(`Utworzono konto trenerki ${email} ze zmiennych ADMIN_EMAIL i ADMIN_PASSWORD.`);
    return (setupCode = null);
  }
  const raw = randomBytes(5).toString("hex").toUpperCase();
  setupCode = `${raw.slice(0, 5)}-${raw.slice(5)}`;
  log(`Brak konta trenerki. Kod do założenia konta w /panel: ${setupCode}`);
  return setupCode;
}

const adminLimiter = makeLimiter(10, 15 * 60_000);
const clientLimiter = makeLimiter(10, 15 * 60_000);
export function resetAuthLimits() {
  adminLimiter.reset();
  clientLimiter.reset();
}

const TOO_MANY = { error: "Zbyt wiele prób. Spróbuj za kilkanaście minut." };

export async function authRoutes(app: FastifyInstance) {
  app.get("/api/auth/status", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    return { admin: currentAdmin(req), setupNeeded: adminCount() === 0 };
  });

  app.post("/api/auth/setup", async (req, reply) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    if (adminCount() > 0) return reply.status(409).send({ error: "Konto trenerki już istnieje. Zaloguj się." });
    if (adminLimiter.blocked(`setup:${req.ip}`)) return reply.status(429).send(TOO_MANY);
    const code = typeof b.code === "string" ? b.code.trim().toUpperCase() : "";
    if (!setupCode || code !== setupCode) {
      adminLimiter.fail(`setup:${req.ip}`);
      return reply.status(403).send({ error: "Nieprawidłowy kod. Znajdziesz go w logach serwera na Railway." });
    }
    const email = normalEmail(b.email);
    if (!email) return reply.status(400).send({ error: "Podaj prawidłowy e-mail." });
    const problem = passwordProblem(b.password);
    if (problem) return reply.status(400).send({ error: problem });
    const name = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 80) : "Trenerka";
    const r = getDb().prepare("INSERT INTO admins (email, name, password_hash) VALUES (?, ?, ?)").run(email, name, hashPassword(b.password as string));
    setupCode = null;
    const id = Number(r.lastInsertRowid);
    startSession(reply, id);
    return { admin: { id, email, name } };
  });

  app.post("/api/auth/login", async (req, reply) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const email = normalEmail(b.email) ?? "";
    const key = `${req.ip}:${email}`;
    if (adminLimiter.blocked(key)) return reply.status(429).send(TOO_MANY);
    const row = getDb().prepare("SELECT id, email, name, password_hash FROM admins WHERE email=?").get(email) as
      | (Admin & { password_hash: string })
      | undefined;
    if (!row || typeof b.password !== "string" || !verifyPassword(b.password, row.password_hash)) {
      adminLimiter.fail(key);
      return reply.status(401).send({ error: "Nieprawidłowy e-mail lub hasło." });
    }
    startSession(reply, row.id);
    return { admin: { id: row.id, email: row.email, name: row.name } };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const token = readCookie(req, COOKIE);
    if (token) getDb().prepare("DELETE FROM admin_sessions WHERE token_hash=?").run(sha256(token));
    reply.header("Set-Cookie", sessionCookie("", 0));
    return { ok: true };
  });

  app.post("/api/auth/password", async (req, reply) => {
    const admin = currentAdmin(req);
    if (!admin) return reply.status(401).send({ error: "Zaloguj się do panelu." });
    const b = (req.body ?? {}) as Record<string, unknown>;
    const db = getDb();
    const row = db.prepare("SELECT password_hash FROM admins WHERE id=?").get(admin.id) as { password_hash: string };
    if (typeof b.current !== "string" || !verifyPassword(b.current, row.password_hash))
      return reply.status(400).send({ error: "Obecne hasło jest nieprawidłowe." });
    const problem = passwordProblem(b.next);
    if (problem) return reply.status(400).send({ error: problem });
    db.prepare("UPDATE admins SET password_hash=? WHERE id=?").run(hashPassword(b.next as string), admin.id);
    // Sign out other devices, keep this one.
    db.prepare("DELETE FROM admin_sessions WHERE admin_id=? AND token_hash<>?").run(admin.id, sha256(readCookie(req, COOKIE) ?? ""));
    return { ok: true };
  });

  // ── Client login ─────────────────────────────────────────────────────────
  // A client first opens her personal link, then sets an e-mail and password in
  // the app (POST /api/me/account). After that she can log in on any device,
  // including the store app; the login hands back her app token.
  app.post("/api/client-auth/login", async (req, reply) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const email = normalEmail(b.email) ?? "";
    const key = `${req.ip}:${email}`;
    if (clientLimiter.blocked(key)) return reply.status(429).send(TOO_MANY);
    const row = getDb().prepare("SELECT access_token, password_hash FROM clients WHERE email=?").get(email) as
      | { access_token: string | null; password_hash: string | null }
      | undefined;
    if (!row || typeof b.password !== "string" || !verifyPassword(b.password, row.password_hash)) {
      clientLimiter.fail(key);
      return reply.status(401).send({ error: "Nieprawidłowy e-mail lub hasło." });
    }
    if (!row.access_token) return reply.status(403).send({ error: "Dostęp do aplikacji jest wyłączony. Napisz do trenerki." });
    return { token: row.access_token };
  });
}
