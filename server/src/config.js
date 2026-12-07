import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
const isUrl = (u) => /^(libsql|https?):/.test(u || "");

export function loadConfig(overrides = {}) {
  // The hosted database (Turso, connected through Vercel's Storage tab).
  const dbUrl = process.env.TURSO_DATABASE_URL || (isUrl(process.env.DATABASE_URL) ? process.env.DATABASE_URL : "");
  const config = {
    isProd,
    isVercel: process.env.VERCEL === "1",
    port: Number(process.env.PORT) || 5000,
    jwtSecret: process.env.JWT_SECRET || (isProd ? "" : "dev-only-secret-change-me"),
    clientOrigins: (process.env.CLIENT_ORIGIN || "http://localhost:3000,http://localhost:4173,http://localhost:5173")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    // hosted database URL, or a local SQLite file
    dbPath: dbUrl || process.env.DB_PATH || path.join(here, "..", "data", "app.db"),
    dbAuthToken: process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN || "",
    anthropicKey: process.env.ANTHROPIC_API_KEY || "",
    geminiKey: process.env.GEMINI_API_KEY || "",
    geminiBaseUrl: (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/+$/, ""),
    model: process.env.ANTHROPIC_MODEL || (process.env.GEMINI_API_KEY ? "gemini-3.5-flash-lite" : "claude-sonnet-5-5"),
    anthropicBaseUrl: (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/+$/, ""),
    // request limits (tests raise these)
    authRateMax: 40, // per 15 min per IP, on /api/auth
    aiRateMax: 40, // per minute per IP, on /api/ai
    ...overrides,
  };
  if (!config.jwtSecret) {
    throw new Error("JWT_SECRET must be set when NODE_ENV=production (see server/.env.example).");
  }
  return config;
}
