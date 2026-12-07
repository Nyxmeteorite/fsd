
import * as React from "react";
import { Layers, Loader2, RotateCw, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { generateFlashcards, type Flashcard } from "@/lib/ai";
import { useStudyStore } from "@/lib/study-store";
import { NoDocumentNotice } from "./upload-panel";
import { TtsButton } from "./tts-button";
import { cn } from "@/lib/utils";

export function FlashcardsPanel({ onLoadSample }: { onLoadSample: () => void }) {
  const { docText, recordCardReview } = useStudyStore();
  const [cards, setCards] = React.useState<Flashcard[] | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [flipped, setFlipped] = React.useState<Set<number>>(new Set());
  const [mastered, setMastered] = React.useState<Set<number>>(new Set());

  const hasDoc = Boolean(docText);

  const generate = async () => {
    if (!docText || loading) return;
    setLoading(true);
    setCards(null);
    setFlipped(new Set());
    setMastered(new Set());
    const data = await generateFlashcards(docText);
    setCards(data);
    setLoading(false);
  };

  const toggleFlip = (id: number) => {
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const markMastered = (id: number) => {
    if (mastered.has(id)) return;
    setMastered((prev) => new Set(prev).add(id));
    recordCardReview(true);
  };

  const masteredPct = cards && cards.length > 0 ? Math.round((mastered.size / cards.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-semibold">Active Recall Flashcards</h3>
            <p className="text-sm text-muted-foreground">
              Auto-generated key-term cards. Flip, test yourself, mark as mastered
            </p>
          </div>
        </div>
        <Button onClick={generate} disabled={!hasDoc || loading} className="gap-2">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {cards ? "Regenerate" : "Generate flashcards"}
        </Button>
      </div>

      {/* Body */}
      {!hasDoc ? (
        <div className="rounded-2xl border bg-card shadow-sm">
          <NoDocumentNotice feature="Flashcards" onLoadSample={onLoadSample} />
        </div>
      ) : loading ? (
        <div className="flex h-[300px] flex-col items-center justify-center gap-4 rounded-2xl border bg-card shadow-sm">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="font-medium text-muted-foreground">Mining key terms and definitions…</p>
        </div>
      ) : cards && cards.length > 0 ? (
        <>
          <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                Mastered {mastered.size} of {cards.length}
              </span>
              <span className="font-bold text-primary">{masteredPct}%</span>
            </div>
            <Progress value={masteredPct} className="h-2" />
            <p className="text-xs text-muted-foreground">
              Tip: flip a card, try to answer out loud, then reveal. Progress feeds your study dashboard.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map((card) => {
              const isFlipped = flipped.has(card.id);
              const isMastered = mastered.has(card.id);
              return (
                <div key={card.id} className="flip-scene h-56">
                  <div className={cn("flip-inner", isFlipped && "is-flipped")}>
                    {/* Front */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Flip flashcard"
                      onClick={() => toggleFlip(card.id)}
                      onKeyDown={(e) => e.key === "Enter" && toggleFlip(card.id)}
                      className="flip-face flex cursor-pointer flex-col rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
                    >
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                          Card {card.id}
                        </span>
                        <div onClick={(e) => e.stopPropagation()}>
                          <TtsButton text={card.back} label="" className="h-8 w-8 p-0" />
                        </div>
                      </div>
                      <p className="flex flex-1 items-center justify-center px-2 text-center text-[15px] font-semibold leading-relaxed">
                        {card.front}
                      </p>
                      <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                        <RotateCw className="h-3 w-3" /> Click to flip
                      </p>
                    </div>

                    {/* Back */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Flip flashcard back"
                      onClick={() => toggleFlip(card.id)}
                      onKeyDown={(e) => e.key === "Enter" && toggleFlip(card.id)}
                      className="flip-face flip-back flex cursor-pointer flex-col rounded-2xl border-2 border-primary/30 bg-primary/5 p-5 shadow-sm"
                    >
                      <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
                        Answer
                      </span>
                      <p className="flex flex-1 items-center justify-center px-2 text-center text-[15px] font-medium leading-relaxed">
                        {card.back}
                      </p>
                      <div onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          variant={isMastered ? "ghost" : "default"}
                          disabled={isMastered}
                          onClick={() => markMastered(card.id)}
                          className="w-full gap-1.5"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {isMastered ? "Mastered ✓" : "I knew this, mark mastered"}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="flex h-[300px] flex-col items-center justify-center gap-3 rounded-2xl border bg-card text-center shadow-sm">
          <div className="rounded-2xl bg-muted p-4">
            <Layers className="h-8 w-8 text-muted-foreground/60" />
          </div>
          <p className="font-medium">Ready when you are</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Click <b>Generate flashcards</b> and the AI extracts definitions and key facts
            from your document into flip-style cards.
          </p>
        </div>
      )}
    </div>
  );
}
