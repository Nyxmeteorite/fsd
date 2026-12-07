import { Router } from "express";
import { z } from "zod";
import { parse, wrap } from "../middleware/errors.js";
import { requireAuth } from "../middleware/auth.js";

const nn = z.number().finite().min(0).max(1e9);
const progressSchema = z.object({
  stats: z.object({
    docsStudied: nn,
    cardsReviewed: nn,
    cardsMastered: nn,
    quizzesTaken: nn,
    quizScoreSum: nn,
    bestQuizScore: nn,
    recentQuizScores: z.array(z.number().finite().min(0).max(100)).max(20),
    focusSessions: nn,
    focusMinutes: nn,
  }),
  activity: z
    .record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Activity keys must be YYYY-MM-DD dates."), nn)
    .refine((o) => Object.keys(o).length <= 800, "Too many activity days."),
  prefs: z.object({ ttsRate: z.number().min(0.5).max(2) }),
});

export function progressRoutes(ctx) {
  const { db } = ctx;
  const r = Router();
  r.use(requireAuth(ctx));

  r.get(
    "/",
    wrap(async (req, res) => {
      const row = await db.get("SELECT stats, activity, prefs, updated_at FROM progress WHERE user_id = ?", req.user.id);
      if (!row) return res.json({ progress: null });
      res.json({
        progress: { stats: JSON.parse(row.stats), activity: JSON.parse(row.activity), prefs: JSON.parse(row.prefs), updatedAt: row.updated_at },
      });
    })
  );

  r.put(
    "/",
    wrap(async (req, res) => {
      const body = parse(progressSchema, req.body);
      await db.run(
        `INSERT INTO progress (user_id, stats, activity, prefs, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET stats = excluded.stats, activity = excluded.activity,
         prefs = excluded.prefs, updated_at = excluded.updated_at`,
        req.user.id,
        JSON.stringify(body.stats),
        JSON.stringify(body.activity),
        JSON.stringify(body.prefs)
      );
      res.json({ ok: true });
    })
  );

  r.delete(
    "/",
    wrap(async (req, res) => {
      await db.run("DELETE FROM progress WHERE user_id = ?", req.user.id);
      res.json({ ok: true });
    })
  );

  return r;
}
