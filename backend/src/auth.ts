import { FastifyReply, FastifyRequest } from "fastify";

// Admin login is switched off for now: the panel is open while the studio
// tries the app out. A proper login system replaces this later; every admin
// route already goes through this one function, so that is the only place
// to change.
export function requireAdmin(_req: FastifyRequest, _reply: FastifyReply): boolean {
  return true;
}
