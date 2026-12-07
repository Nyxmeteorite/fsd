import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { HttpError, parse, wrap } from "../middleware/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { extractText } from "../extract.js";

const MAX_DOCS_PER_USER = 50;
const MAX_TEXT = 400_000;
// Vercel rejects request bodies above 4.5 MB before they reach the app, so stay just under.
const MAX_UPLOAD = 4 * 1024 * 1024;

const docSchema = z.object({
  name: z.string().trim().min(1, "Document needs a name.").max(200),
  text: z.string().min(1, "Document text is empty.").max(MAX_TEXT, "Document is too long (limit 400,000 characters)."),
});

const wordCount = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const iso = (s) => (s.includes("T") ? s : s.replace(" ", "T") + "Z");
const summary = (d) => ({ id: d.id, name: d.name, wordCount: d.word_count, createdAt: iso(d.created_at), updatedAt: iso(d.updated_at) });

export function documentRoutes(ctx) {
  const { db } = ctx;
  const r = Router();
  r.use(requireAuth(ctx));

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD, files: 1 } });

  /** Turn an uploaded .txt / .md / .pdf / .docx into plain text. Nothing is stored. */
  r.post(
    "/extract",
    upload.single("file"),
    wrap(async (req, res) => {
      if (!req.file) throw new HttpError(400, 'Attach a file in the "file" field.');
      const name = path.basename(req.file.originalname || "document");
      const { text, truncated } = await extractText(req.file.buffer, name);
      res.json({ name, text, words: wordCount(text), truncated });
    })
  );

  r.get(
    "/",
    wrap(async (req, res) => {
      const rows = await db.all(
        "SELECT id, name, word_count, created_at, updated_at FROM documents WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT ?",
        req.user.id,
        MAX_DOCS_PER_USER
      );
      res.json({ documents: rows.map(summary) });
    })
  );

  /** Save a document. Saving the same name again updates it instead of duplicating. */
  r.post(
    "/",
    wrap(async (req, res) => {
      const body = parse(docSchema, req.body);
      const words = wordCount(body.text);
      const existing = await db.get("SELECT id FROM documents WHERE user_id = ? AND name = ?", req.user.id, body.name);
      let id;
      if (existing) {
        await db.run("UPDATE documents SET text = ?, word_count = ?, updated_at = datetime('now') WHERE id = ?", body.text, words, existing.id);
        id = existing.id;
      } else {
        // keep only the newest MAX_DOCS_PER_USER
        const KEEP_NEWEST = `DELETE FROM documents WHERE user_id = ? AND id NOT IN
             (SELECT id FROM documents WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT ?)`;
        await db.batch([
          { sql: "INSERT INTO documents (user_id, name, text, word_count) VALUES (?, ?, ?, ?)", args: [req.user.id, body.name, body.text, words] },
          { sql: KEEP_NEWEST, args: [req.user.id, req.user.id, MAX_DOCS_PER_USER] },
        ]);
        id = (await db.get("SELECT id FROM documents WHERE user_id = ? AND name = ?", req.user.id, body.name)).id;
      }
      const row = await db.get("SELECT id, name, word_count, created_at, updated_at FROM documents WHERE id = ?", id);
      res.status(existing ? 200 : 201).json({ document: summary(row) });
    })
  );

  r.get(
    "/:id",
    wrap(async (req, res) => {
      const row = await db.get("SELECT * FROM documents WHERE id = ? AND user_id = ?", Number(req.params.id), req.user.id);
      if (!row) throw new HttpError(404, "Document not found.");
      res.json({ document: { ...summary(row), text: row.text } });
    })
  );

  r.delete(
    "/:id",
    wrap(async (req, res) => {
      const info = await db.run("DELETE FROM documents WHERE id = ? AND user_id = ?", Number(req.params.id), req.user.id);
      if (!info.changes) throw new HttpError(404, "Document not found.");
      res.json({ ok: true });
    })
  );

  return r;
}
