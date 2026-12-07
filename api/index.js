/* ---------------------------------------------------------------------------
 *  Vercel serverless entry point.
 *
 *  Every "/api/..." request (see the rewrite in vercel.json) is handed to the
 *  same Express app that runs locally with `npm run server`. The app and its
 *  database connection are created once per function instance, on first use.
 * ------------------------------------------------------------------------- */
import { loadConfig } from "../server/src/config.js";
import { openDb } from "../server/src/db.js";
import { createApp } from "../server/src/app.js";

let appPromise = null;

function boot() {
  const config = loadConfig();
  if (!config.dbAuthToken || !/^(libsql|https?):/.test(config.dbPath)) {
    throw new Error(
      "No database is connected. Open this project in Vercel -> Storage -> add Turso (Marketplace), " +
        "then redeploy. Vercel's local disk is temporary, so accounts would be lost without it."
    );
  }
  const db = openDb(config.dbPath, { authToken: config.dbAuthToken });
  return createApp({ db, config });
}

export default function handler(req, res) {
  appPromise ??= Promise.resolve().then(boot);
  return new Promise((resolve) => {
    res.once("finish", resolve);
    res.once("close", resolve);
    appPromise
      .then((app) => app(req, res))
      .catch((err) => {
        console.error("[api] startup error:", err?.message);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ error: "The server is not set up correctly: " + err.message }));
        } else {
          res.end();
        }
        resolve();
      });
  });
}
