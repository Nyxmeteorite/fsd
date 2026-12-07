import * as React from "react";
import { api, type ServerProgress } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { useBackend } from "@/lib/backend-store";
import { useStudyStore } from "@/lib/study-store";
import { toast } from "@/hooks/use-toast";

/** Merge two progress snapshots without ever losing data (counters only go up). */
export function mergeProgress(local: ServerProgress, server: ServerProgress): ServerProgress {
  const keys = Object.keys(local.stats) as (keyof ServerProgress["stats"])[];
  const stats = { ...local.stats };
  for (const k of keys) {
    if (k === "recentQuizScores") continue;
    (stats[k] as number) = Math.max(local.stats[k] as number, server.stats[k] as number);
  }
  // keep whichever device has taken more quizzes' recent-score list
  stats.recentQuizScores = server.stats.quizzesTaken >= local.stats.quizzesTaken ? server.stats.recentQuizScores : local.stats.recentQuizScores;

  const activity: Record<string, number> = { ...server.activity };
  for (const [day, pts] of Object.entries(local.activity)) activity[day] = Math.max(activity[day] ?? 0, pts);

  return { stats, activity, prefs: server.prefs };
}

const snapshot = (): ServerProgress => {
  const { stats, activity, prefs } = useStudyStore.getState();
  return { stats, activity, prefs };
};

/**
 * Invisible component: keeps the browser and the server in step.
 *  - checks the backend / session once at startup
 *  - when signed in: merges progress with the server, then pushes changes
 *  - auto-saves each uploaded document to the user's account
 */
export function BackendSync() {
  const userId = useAuthStore((s) => s.user?.id);

  // startup + "session expired" handling
  React.useEffect(() => {
    useBackend.getState().check();
    useAuthStore.getState().restoreSession();
    const onUnauthorized = () => {
      if (useAuthStore.getState().user) {
        useAuthStore.getState().signOut();
        toast({ title: "Session expired", description: "Please sign in again to keep syncing.", variant: "destructive" });
      }
    };
    window.addEventListener("asa-unauthorized", onUnauthorized);
    return () => window.removeEventListener("asa-unauthorized", onUnauthorized);
  }, []);

  // sync while signed in
  React.useEffect(() => {
    if (userId === undefined) return;
    let cancelled = false;
    let progressTimer: number | undefined;
    let docTimer: number | undefined;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        const { progress } = await api.getProgress();
        const local = snapshot();
        const merged = progress ? mergeProgress(local, progress) : local;
        if (cancelled) return;
        useStudyStore.getState().applyServerProgress(merged);
        await api.putProgress(merged);
      } catch {
        /* offline: keep working locally, we will push on the next change */
      }
      if (cancelled) return;

      unsubscribe = useStudyStore.subscribe((s, prev) => {
        if (s.stats !== prev.stats || s.activity !== prev.activity || s.prefs !== prev.prefs) {
          window.clearTimeout(progressTimer);
          progressTimer = window.setTimeout(() => {
            api.putProgress(snapshot()).catch(() => {});
          }, 1500);
        }
        if (!s.isSample && s.docName && s.docText && (s.docName !== prev.docName || s.docText !== prev.docText)) {
          const name = s.docName;
          const text = s.docText;
          window.clearTimeout(docTimer);
          docTimer = window.setTimeout(() => {
            api
              .saveDoc(name, text)
              .then(() => useBackend.getState().bumpDocs())
              .catch(() => {});
          }, 800);
        }
      });
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(progressTimer);
      window.clearTimeout(docTimer);
      unsubscribe?.();
    };
  }, [userId]);

  return null;
}
