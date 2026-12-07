import { loadConfig } from "./config.js";
import { openDb } from "./db.js";
import { createApp } from "./app.js";

const config = loadConfig();
const db = openDb(config.dbPath, { authToken: config.dbAuthToken });
const app = createApp({ db, config });

const server = app.listen(config.port, () => {
  console.log("");
  console.log("  AI Study Assistant API");
  console.log(`  -> http://localhost:${config.port}/api/health`);
  console.log(`  Database : ${db.remote ? "hosted" : "local file"} (${config.dbPath})`);
  console.log(`  AI       : ${config.geminiKey || config.anthropicKey ? `ON (${config.model})` : "OFF (no GEMINI_API_KEY or ANTHROPIC_API_KEY; frontend uses its offline engine)"}`);
  console.log(`  CORS     : ${config.clientOrigins.join(", ")}`);
  if (!config.isProd && !process.env.JWT_SECRET) console.log("  WARNING  : using a development JWT secret. Set JWT_SECRET in .env.");
  console.log("");
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") console.error(`\n  Port ${config.port} is already in use. Close the other program or set PORT in .env.\n`);
  else console.error(err);
  process.exit(1);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
