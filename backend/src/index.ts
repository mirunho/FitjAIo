import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";
import Fastify from "fastify";
import { adminGuard, authRoutes, prepareFirstAdmin } from "./auth";
import cors from "@fastify/cors";
import staticFiles from "@fastify/static";
import { sessionRoutes } from "./routes/sessions";
import { clientRoutes } from "./routes/clients";
import { aiRoutes } from "./routes/ai";
import { registrationRoutes } from "./routes/registrations";
import { cancelledClassesRoutes } from "./routes/cancelled-classes";
import { leadRoutes } from "./routes/leads";
import { siteRoutes } from "./routes/site";
import { coachRoutes } from "./routes/coach";
import { meRoutes } from "./routes/me";
import { getDb } from "./db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === "production";

// Initialise DB + run migrations + seed history (all in getDb on first call)
getDb();

const app = Fastify({ logger: isProd ? false : true, trustProxy: true, routerOptions: { ignoreTrailingSlash: true } });

// The website is served from the same origin. Cross-origin calls come from the store
// app (Capacitor serves it from capacitor://localhost on iOS, https://localhost on
// Android) and, in development, from the Vite server.
const APP_ORIGINS = ["capacitor://localhost", "https://localhost", "http://localhost"];
await app.register(cors, {
  origin: isProd ? APP_ORIGINS : [...APP_ORIGINS, "http://localhost:5173", "http://localhost:3000"],
  methods: ["GET", "HEAD", "POST", "PUT", "DELETE"],
});

adminGuard(app);
prepareFirstAdmin();

await app.register(authRoutes);
await app.register(sessionRoutes);
await app.register(clientRoutes);
await app.register(aiRoutes);
await app.register(registrationRoutes);
await app.register(cancelledClassesRoutes);
await app.register(leadRoutes);
await app.register(siteRoutes);
await app.register(coachRoutes);
await app.register(meRoutes);

app.get("/health", async () => ({ status: "ok" }));

// Serve built frontend in production
if (isProd) {
  const distPath = path.join(__dirname, "..", "..", "frontend", "dist");
  await app.register(staticFiles, { root: distPath, prefix: "/" });
  // SPA fallback - serve index.html for any unknown route
  app.setNotFoundHandler((_req, reply) => {
    reply.sendFile("index.html");
  });
}

const port = Number(process.env.PORT) || 8000;
await app.listen({ port, host: "0.0.0.0" });
console.log(`FitjAIo running on http://localhost:${port} [${isProd ? "production" : "development"}]`);
