import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { errorHandler } from "./middleware/errors.js";
import { authRoutes } from "./routes/auth.js";
import { documentRoutes } from "./routes/documents.js";
import { progressRoutes } from "./routes/progress.js";
import { aiRoutes } from "./routes/ai.js";
import { createAi } from "./ai/claude.js";

/** True when a request's Origin is the site the request itself was sent to. */
const reqHostIs = (req, origin) => {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (!host) return false;
  const proto = req.headers["x-forwarded-proto"] || "https";
  return origin === `${proto}://${host}`;
};

/** Builds the Express app. Kept separate from index.js so tests can use it without opening a port. */
export function createApp({ db, config, fetchImpl }) {
  const ai = createAi(config, fetchImpl);
  const ctx = { db, config, ai };
  const app = express();

  app.set("trust proxy", 1); // correct client IPs behind Render / other proxies
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    // wrapped per request so the rule below can compare Origin with the request's own host
    (req, res, next) =>
      cors({
        origin(origin, cb) {
          // no Origin header = curl / server-to-server: allow
          if (!origin || config.clientOrigins.includes("*") || config.clientOrigins.includes(origin)) return cb(null, true);
          // The frontend served from this same host (frontend + API on one domain, e.g. Vercel).
          if (reqHostIs(req, origin)) return cb(null, true);
          // In development accept any localhost / 127.0.0.1 port (Vite may pick 3001 if 3000 is busy).
          if (!config.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return cb(null, true);
          cb(new Error("Origin not allowed by CORS"));
        },
      })(req, res, next)
  );
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (req, res) =>
    res.json({ ok: true, service: "ai-study-assistant-api", time: new Date().toISOString(), ai: { enabled: ai.enabled, model: ai.enabled ? ai.model : null } })
  );

  const limiter = (max, windowMs, message) =>
    rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { error: message } });

  app.use("/api/auth", limiter(config.authRateMax, 15 * 60 * 1000, "Too many attempts. Please wait a few minutes and try again."), authRoutes(ctx));
  app.use("/api/documents", documentRoutes(ctx));
  app.use("/api/progress", progressRoutes(ctx));
  app.use("/api/ai", limiter(config.aiRateMax, 60 * 1000, "You are sending requests too quickly. Please slow down."), aiRoutes(ctx));

  app.use((req, res) => res.status(404).json({ error: "Not found" }));
  app.use(errorHandler);
  return app;
}
