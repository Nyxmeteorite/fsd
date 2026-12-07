import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";

/* ---------------------------------------------------------------------------
 *  Database access.
 *
 *  The SQL is ordinary SQLite in every case; only the connection differs:
 *    • "libsql://..." / "https://..."  -> a hosted Turso database (production
 *                                        on Vercel, where the local disk is
 *                                        temporary and not shared)
 *    • a file path                     -> a local SQLite file (development)
 *    • ":memory:"                      -> in-memory database (tests)
 *
 *  Routes use the four small helpers get / all / run / batch so they never
 *  deal with the connection type.
 * ------------------------------------------------------------------------- */

const SCHEMA = `
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT    NOT NULL,
      email         TEXT    NOT NULL UNIQUE,
      college       TEXT    NOT NULL DEFAULT '',
      password_hash TEXT    NOT NULL,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name       TEXT    NOT NULL,
      text       TEXT    NOT NULL,
      word_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_documents_user ON documents (user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS progress (
      user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      stats      TEXT NOT NULL,
      activity   TEXT NOT NULL,
      prefs      TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `;

const isRemoteUrl = (u) => /^(libsql|https?):/.test(u);
const num = (v) => (typeof v === "bigint" ? Number(v) : v);

/** Open (and create / migrate) the database. Pass ":memory:" for tests. */
export function openDb(target, { authToken = "" } = {}) {
  let client;
  if (target === ":memory:") {
    client = createClient({ url: ":memory:" });
  } else if (isRemoteUrl(target)) {
    if (!authToken) throw new Error("A database auth token is required for the hosted database (TURSO_AUTH_TOKEN).");
    client = createClient({ url: target, authToken });
  } else {
    const file = path.resolve(target);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    client = createClient({ url: `file:${file.replace(/\\/g, "/")}` });
  }

  const remote = isRemoteUrl(target);

  /** Run the schema. Hosted databases run all statements as one transaction. */
  async function migrate() {
    // A hosted database enforces foreign keys itself; locally it must be switched on.
    if (!remote) await client.execute("PRAGMA foreign_keys = ON");
    const statements = SCHEMA.split(";").map((s) => s.trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql, args: [] })), "write");
  }

  const migratePromise = migrate().catch((err) => {
    console.error("[db] could not prepare the database:", err?.message);
    throw err;
  });

  async function execute(sql, args) {
    await migratePromise;
    return client.execute({ sql, args });
  }

  return {
    /** First row, or null. */
    async get(sql, ...args) {
      const row = (await execute(sql, args)).rows[0];
      return row ? { ...row } : null;
    },
    /** All rows. */
    async all(sql, ...args) {
      return (await execute(sql, args)).rows.map((row) => ({ ...row }));
    },
    /** Write. Resolves to { changes, lastInsertRowid }. */
    async run(sql, ...args) {
      const r = await execute(sql, args);
      return { changes: num(r.rowsAffected), lastInsertRowid: num(r.lastInsertRowid) };
    },
    /** Run several writes as one transaction. stmts: [{ sql, args }] */
    async batch(stmts) {
      await migratePromise;
      await client.batch(stmts.map((s) => ({ sql: s.sql, args: s.args ?? [] })), "write");
    },
    remote,
    close: () => client.close(),
  };
}
