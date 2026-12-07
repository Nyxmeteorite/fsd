/* -------------------------------------------------------------------------- */
/*  AI facade used by every study panel.                                      */
/*                                                                            */
/*  Signed in + server has an API key  -> real AI answers from the backend.   */
/*  Anything else (offline, signed out, server error) -> the built-in         */
/*  rule-based engine in demo-engine.ts, so the app always works.             */
/* -------------------------------------------------------------------------- */

import * as local from "./demo-engine";
import { api, getToken } from "./api";
import { useBackend } from "./backend-store";
import { toast } from "@/hooks/use-toast";

export type { SummaryMode, Flashcard, QuizQuestion, ExamPrep, StudyNotes } from "./demo-engine";
import type { SummaryMode } from "./demo-engine";

let warned = false;

async function smart<T>(remote: () => Promise<T>, offline: () => Promise<T>): Promise<T> {
  if (!getToken() || !useBackend.getState().aiEnabled) return offline();
  try {
    return await remote();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown error";
    console.warn("[ai] server could not answer, using offline engine:", msg);
    if (!warned) {
      warned = true; // only tell the user once per page load
      toast({ title: "Used the offline engine instead", description: `The AI server could not answer (${msg})`, variant: "destructive" });
    }
    return offline();
  }
}

export const generateSummary = (text: string, mode: SummaryMode) =>
  smart(
    async () => (await api.ai.summary(text, mode)).result,
    () => local.generateSummary(text, mode)
  );

export const generateFlashcards = (text: string) =>
  smart(
    async () => (await api.ai.flashcards(text)).cards,
    () => local.generateFlashcards(text)
  );

export const generateQuiz = (text: string) =>
  smart(
    async () => (await api.ai.quiz(text)).questions,
    () => local.generateQuiz(text)
  );

export const generateExamPrep = (text: string) =>
  smart(
    async () => (await api.ai.examPrep(text)).prep,
    () => local.generateExamPrep(text)
  );

export const formatStudyNotes = (raw: string, sourceTitle?: string) =>
  smart(
    async () => (await api.ai.notes(raw, sourceTitle)).notes,
    () => local.formatStudyNotes(raw, sourceTitle)
  );

export const answerFromDocument = (docText: string, question: string) =>
  smart(
    async () => (await api.ai.chat(docText, question)).answer,
    () => local.answerFromDocument(docText, question)
  );
