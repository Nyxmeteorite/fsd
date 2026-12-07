
import * as React from "react";
import {
  CheckSquare,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Sparkles,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { generateQuiz, type QuizQuestion } from "@/lib/ai";
import { useStudyStore } from "@/lib/study-store";
import { NoDocumentNotice } from "./upload-panel";
import { cn } from "@/lib/utils";

interface QuizState {
  selected: (number | null)[];
  revealed: boolean[];
}

export function QuizPanel({ onLoadSample }: { onLoadSample: () => void }) {
  const { docText, recordQuiz } = useStudyStore();
  const [questions, setQuestions] = React.useState<QuizQuestion[] | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [state, setState] = React.useState<QuizState>({ selected: [], revealed: [] });
  const [recorded, setRecorded] = React.useState(false);

  const hasDoc = Boolean(docText);

  const generate = async () => {
    if (!docText || loading) return;
    setLoading(true);
    setQuestions(null);
    setRecorded(false);
    const data = await generateQuiz(docText);
    setQuestions(data);
    setState({ selected: data.map(() => null), revealed: data.map(() => false) });
    setLoading(false);
  };

  const select = (qIndex: number, optIndex: number) => {
    if (state.revealed[qIndex]) return;
    setState((prev) => {
      const selected = [...prev.selected];
      selected[qIndex] = optIndex;
      return { ...prev, selected };
    });
  };

  const reveal = (qIndex: number) => {
    if (!questions || state.revealed[qIndex] || state.selected[qIndex] === null) return;
    const willComplete = checkedCount + 1 === questions.length;
    setState((prev) => {
      const revealed = [...prev.revealed];
      revealed[qIndex] = true;
      return { ...prev, revealed };
    });
    // Record the finished attempt in the study dashboard (event-driven, not
    // inside an effect, so the store write happens exactly once).
    if (willComplete && !recorded) {
      const finalScore = questions.reduce(
        (acc, q, i) => acc + (state.selected[i] === q.correctIndex ? 1 : 0),
        0
      );
      recordQuiz(Math.round((finalScore / questions.length) * 100));
      setRecorded(true);
    }
  };

  const checkedCount = state.revealed.filter(Boolean).length;
  const score =
    questions && checkedCount === questions.length
      ? questions.reduce(
          (acc, q, i) => acc + (state.selected[i] === q.correctIndex ? 1 : 0),
          0
        )
      : 0;
  const scorePct = questions ? Math.round((score / questions.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CheckSquare className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-semibold">Practice Quiz</h3>
            <p className="text-sm text-muted-foreground">
              5 generated MCQs with instant feedback and explanations
            </p>
          </div>
        </div>
        <Button onClick={generate} disabled={!hasDoc || loading} className="gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {questions ? "Generate new quiz" : "Generate quiz"}
        </Button>
      </div>

      {/* Body */}
      {!hasDoc ? (
        <div className="rounded-2xl border bg-card shadow-sm">
          <NoDocumentNotice feature="The practice quiz" onLoadSample={onLoadSample} />
        </div>
      ) : loading ? (
        <div className="flex h-[300px] flex-col items-center justify-center gap-4 rounded-2xl border bg-card shadow-sm">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="font-medium text-muted-foreground">Setting your question paper…</p>
        </div>
      ) : questions && questions.length > 0 ? (
        <>
          {/* Progress */}
          <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                Answered {checkedCount} of {questions.length}
              </span>
              <span className="font-bold text-primary">{scorePct}% so far</span>
            </div>
            <Progress value={(checkedCount / questions.length) * 100} className="h-2" />
          </div>

          {/* Final score card */}
          {checkedCount === questions.length && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-primary/30 bg-primary/5 p-8 text-center shadow-sm">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Award className="h-8 w-8" />
              </span>
              <p className="text-2xl font-extrabold">
                {score} / {questions.length} correct
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {scorePct >= 80
                  ? "Excellent! You're exam-ready on this material."
                  : scorePct >= 50
                  ? "Good effort! Review the explanations below and try again."
                  : "Keep going: re-read the summaries, then retake the quiz."}
              </p>
              <p className="text-xs text-muted-foreground">Score saved to your study dashboard.</p>
            </div>
          )}

          {/* Questions */}
          {questions.map((q, qIndex) => {
            const revealed = state.revealed[qIndex];
            const selected = state.selected[qIndex];
            const correct = selected === q.correctIndex;
            return (
              <div key={q.id} className="rounded-2xl border bg-card p-6 shadow-sm">
                <div className="mb-5 flex items-start gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                    {qIndex + 1}
                  </span>
                  <h3 className="pt-1 text-[15.5px] font-semibold leading-relaxed">{q.question}</h3>
                </div>

                <div className="space-y-2.5 pl-0 sm:pl-11.5">
                  {q.options.map((opt, oIndex) => {
                    const isSelected = selected === oIndex;
                    const isCorrect = oIndex === q.correctIndex;
                    let cls =
                      "bg-background border-border hover:border-primary/40 hover:bg-muted/50";
                    if (revealed && isCorrect) cls = "border-primary bg-primary/10 text-primary";
                    else if (revealed && isSelected && !isCorrect)
                      cls = "border-destructive/50 bg-destructive/10 text-destructive";
                    else if (isSelected) cls = "border-primary bg-primary/5";
                    return (
                      <button
                        key={oIndex}
                        onClick={() => select(qIndex, oIndex)}
                        disabled={revealed}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all disabled:cursor-default",
                          cls
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                            isSelected ? "border-primary bg-primary text-primary-foreground" : ""
                          )}
                        >
                          {String.fromCharCode(65 + oIndex)}
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 sm:pl-11.5">
                  {!revealed ? (
                    <Button
                      onClick={() => reveal(qIndex)}
                      disabled={selected === null}
                      size="sm"
                      className="gap-1.5"
                    >
                      Check answer <ChevronRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <div
                      className={cn(
                        "rounded-xl border-2 p-4",
                        correct
                          ? "border-primary/40 bg-primary/5"
                          : "border-destructive/40 bg-destructive/5"
                      )}
                    >
                      <div className="mb-1.5 flex items-center gap-2.5">
                        {correct ? (
                          <>
                            <CheckCircle2 className="h-5 w-5 text-primary" />
                            <span className="font-bold text-primary">Correct!</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-5 w-5 text-destructive" />
                            <span className="font-bold text-destructive">
                              Not quite. The right answer is highlighted.
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">{q.explanation}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </>
      ) : (
        <div className="flex h-[300px] flex-col items-center justify-center gap-3 rounded-2xl border bg-card text-center shadow-sm">
          <div className="rounded-2xl bg-muted p-4">
            <CheckSquare className="h-8 w-8 text-muted-foreground/60" />
          </div>
          <p className="font-medium">Generate your quiz</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            The AI turns your document into a 5-question multiple-choice test with
            instant feedback and source-quoted explanations.
          </p>
        </div>
      )}
    </div>
  );
}
