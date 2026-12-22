import { FastifyReply, FastifyRequest } from "fastify";

// Admin endpoints (leads, site settings) are protected by ADMIN_TOKEN sent as
// the x-admin-token header. Without ADMIN_TOKEN they stay open in development
// only; in production they are refused so nobody can read leads or edit prices.
export function requireAdmin(req: FastifyRequest, reply: FastifyReply): boolean {
  const token = process.env.ADMIN_TOKEN;
  if (!token) {
    if (process.env.NODE_ENV === "production") {
      reply.status(503).send({ error: "Ustaw zmienną ADMIN_TOKEN na serwerze, aby korzystać z panelu." });
      return false;
    }
    return true;
  }
  if (req.headers["x-admin-token"] === token) return true;
  reply.status(401).send({ error: "unauthorized" });
  return false;
}
