
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { ServerProgress } from "./api";

/* -------------------------------------------------------------------------- */
/*  Study store: document state + usage statistics (localStorage-persisted)   */
/* -------------------------------------------------------------------------- */

export interface StudyStats {
  docsStudied: number;
  cardsReviewed: number;
  cardsMastered: number;
  quizzesTaken: number;
  quizScoreSum: number;
  bestQuizScore: number;
  recentQuizScores: number[];
  focusSessions: number;
  focusMinutes: number;
}

export interface StudyPrefs {
  /** Speech rate for the browser-native text-to-speech (0.5 to 2). */
  ttsRate: number;
}

interface StudyState {
  // Current document context
  docName: string | null;
  docText: string | null;
  isSample: boolean;

  // Non-persisted scratch (e.g. transcript → notes handoff lives in component)
  stats: StudyStats;
  /** 'YYYY-MM-DD' → activity points (persisted) */
  activity: Record<string, number>;
  /** User preferences (persisted) */
  prefs: StudyPrefs;

  setDocument: (name: string, text: string, isSample: boolean) => void;
  clearDocument: () => void;
  recordCardReview: (mastered: boolean) => void;
  recordQuiz: (percent: number) => void;
  recordFocus: (minutes: number) => void;
  recordCodeSession: () => void;
  resetProgress: () => void;
  /** Replace stats / activity / prefs with data merged from the server. */
  applyServerProgress: (p: ServerProgress) => void;
  setTtsRate: (rate: number) => void;
}

const emptyStats: StudyStats = {
  docsStudied: 0,
  cardsReviewed: 0,
  cardsMastered: 0,
  quizzesTaken: 0,
  quizScoreSum: 0,
  bestQuizScore: 0,
  recentQuizScores: [],
  focusSessions: 0,
  focusMinutes: 0,
};

const defaultPrefs: StudyPrefs = { ttsRate: 1.02 };

const todayKey = () => new Date().toISOString().slice(0, 10);

function bumpActivity(activity: Record<string, number>, points: number) {
  const k = todayKey();
  return { ...activity, [k]: (activity[k] ?? 0) + points };
}

export const useStudyStore = create<StudyState>()(
  persist(
    (set) => ({
      docName: null,
      docText: null,
      isSample: false,
      stats: emptyStats,
      activity: {},
      prefs: defaultPrefs,

      setDocument: (name, text, isSample) =>
        set((s) => ({
          docName: name,
          docText: text,
          isSample,
          stats: {
            ...s.stats,
            docsStudied: s.stats.docsStudied + (s.docName === name ? 0 : 1),
          },
          activity: bumpActivity(s.activity, 1),
        })),

      clearDocument: () => set({ docName: null, docText: null, isSample: false }),

      recordCardReview: (mastered) =>
        set((s) => ({
          stats: {
            ...s.stats,
            cardsReviewed: s.stats.cardsReviewed + 1,
            cardsMastered: s.stats.cardsMastered + (mastered ? 1 : 0),
          },
          activity: bumpActivity(s.activity, 2),
        })),

      recordQuiz: (percent) =>
        set((s) => ({
          stats: {
            ...s.stats,
            quizzesTaken: s.stats.quizzesTaken + 1,
            quizScoreSum: s.stats.quizScoreSum + percent,
            bestQuizScore: Math.max(s.stats.bestQuizScore, percent),
            recentQuizScores: [percent, ...s.stats.recentQuizScores].slice(0, 8),
          },
          activity: bumpActivity(s.activity, 5),
        })),

      recordFocus: (minutes) =>
        set((s) => ({
          stats: {
            ...s.stats,
            focusSessions: s.stats.focusSessions + 1,
            focusMinutes: s.stats.focusMinutes + minutes,
          },
          activity: bumpActivity(s.activity, 3),
        })),

      recordCodeSession: () => set((s) => ({ activity: bumpActivity(s.activity, 2) })),

      resetProgress: () => set({ stats: emptyStats, activity: {} }),

      applyServerProgress: (p) => set({ stats: p.stats, activity: p.activity, prefs: p.prefs }),

      setTtsRate: (rate) =>
        set((s) => ({ prefs: { ...s.prefs, ttsRate: Math.min(2, Math.max(0.5, rate)) } })),
    }),
    {
      name: "asa-study-store",
      storage: createJSONStorage(() => localStorage),
      version: 1,
    }
  )
);

/** Consecutive-day streak ending today (or yesterday, so it doesn't vanish at midnight). */
export function computeStreak(activity: Record<string, number>): number {
  const toKey = (d: Date) => {
    const t = new Date(d);
    t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
    return t.toISOString().slice(0, 10);
  };
  let streak = 0;
  const now = new Date();
  const cursor = new Date(now);
  if (!activity[toKey(cursor)]) cursor.setDate(cursor.getDate() - 1);
  while (activity[toKey(cursor)] && (activity[toKey(cursor)] ?? 0) > 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
