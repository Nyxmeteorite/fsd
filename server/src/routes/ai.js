import { Router } from "express";
import { z } from "zod";
import { HttpError, parse, wrap } from "../middleware/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { AiError } from "../ai/claude.js";

const text = z.string().trim().min(20, "The document is too short to work with.").max(400_000);
const schemas = {
  summary: z.object({ text, mode: z.enum(["quick", "detailed", "exam"]).default("quick") }),
  flashcards: z.object({ text }),
  quiz: z.object({ text }),
  examprep: z.object({ text }),
  notes: z.object({ raw: z.string().trim().min(10, "Add some text to turn into notes.").max(400_000), title: z.string().max(200).optional() }),
  chat: z.object({
    text,
    question: z.string().trim().min(1, "Ask a question.").max(2000),
    history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).max(20).optional(),
  }),
};

export function aiRoutes(ctx) {
  const { ai } = ctx;
  const r = Router();

  // Public: lets the frontend show whether real AI is available.
  r.get("/status", (req, res) => res.json({ enabled: ai.enabled, model: ai.enabled ? ai.model : null }));

  r.use(requireAuth(ctx));
  r.use((req, res, next) => (ai.enabled ? next() : next(new HttpError(503, "AI is not configured on the server."))));

  const handle = (key, run) =>
    r.post(
      `/${key}`,
      wrap(async (req, res) => {
        const body = parse(schemas[key], req.body);
        try {
          res.json(await run(body));
        } catch (err) {
          if (err instanceof AiError) throw new HttpError(err.status, err.message);
          throw err;
        }
      })
    );

  handle("summary", async (b) => ({ result: await ai.summary(b.text, b.mode) }));
  handle("flashcards", async (b) => ({ cards: await ai.flashcards(b.text) }));
  handle("quiz", async (b) => ({ questions: await ai.quiz(b.text) }));
  handle("examprep", async (b) => ({ prep: await ai.examPrep(b.text) }));
  handle("notes", async (b) => ({ notes: await ai.notes(b.raw, b.title) }));
  handle("chat", async (b) => ({ answer: await ai.chat(b.text, b.question, b.history) }));

  return r;
}
