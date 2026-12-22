import { createHash } from "crypto";
import type { FastifyInstance } from "fastify";
import { AUTH_SQL, getDb } from "../db";

// Signs every request of a test app in as a trainer: creates the auth tables in the
// test database, one account and one session, and adds the session cookie.
export function asAdmin(app: FastifyInstance): FastifyInstance {
  const db = getDb();
  db.exec(AUTH_SQL);
  const token = "test-session-token";
  db.prepare("INSERT OR IGNORE INTO admins (id, email, password_hash) VALUES (1, 'trenerka@example.com', 'x')").run();
  db.prepare("INSERT OR IGNORE INTO admin_sessions (token_hash, admin_id, expires_at) VALUES (?, 1, datetime('now', '+1 day'))")
    .run(createHash("sha256").update(token).digest("hex"));
  app.addHook("onRequest", async (req) => {
    req.headers.cookie ??= `fd_admin=${token}`;
  });
  return app;
}
