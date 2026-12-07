
import * as React from "react";
import {
  Target,
  Loader2,
  Sparkles,
  Flame,
  ChevronRight,
  ClipboardList,
  Circle,
  CheckCircle2,
  FileDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { generateExamPrep, type ExamPrep } from "@/lib/ai";
import { useStudyStore } from "@/lib/study-store";
import { NoDocumentNotice } from "./upload-panel";
import { downloadText } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

export function ExamPrepPanel({ onLoadSample }: { onLoadSample: () => void }) {
  const { docText } = useStudyStore();
  const [data, setData] = React.useState<ExamPrep | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [checked, setChecked] = React.useState<Set<number>>(new Set());

  const hasDoc = Boolean(docText);

  const generate = async () => {
    if (!docText || loading) return;
    setLoading(true);
    setData(null);
    setChecked(new Set());
    const result = await generateExamPrep(docText);
    setData(result);
    setLoading(false);
  };

  const toggleItem = (i: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const downloadKit = () => {
    if (!data) return;
    const lines = [
      "AI STUDY ASSISTANT",
      "EXAM PREP KIT",
      `Source: ${useStudyStore.getState().docName ?? "document"}`,
      `Generated: ${new Date().toLocaleString()}`,
      "",
      "=".repeat(56),
      "",
      "HIGH-PRIORITY TOPICS",
      ...data.topics.map((t) => `  ${t.weight}%  ${t.term}`),
      "",
      "LIKELY EXAM QUESTIONS",
      ...data.questions.flatMap((q, i) => [`  Q${i + 1}. ${q.question}`, `     A: ${q.answer}`, ""]),
      "REVISION CHECKLIST",
      ...data.checklist.map((c) => `  [${checked.has(data.checklist.indexOf(c)) ? "x" : " "}] ${c}`),
      "",
    ];
    downloadText("exam-prep-kit.txt", lines.join("\n"));
    toast({ title: "Exam prep kit downloaded as .txt" });
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Target className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-semibold">Exam Prep Kit</h3>
            <p className="text-sm text-muted-foreground">
              Priority topics, likely questions and a smart revision checklist
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {data && (
            <Button variant="outline" onClick={downloadKit} className="gap-2">
              <FileDown className="h-4 w-4" />
              Export .txt
            </Button>
          )}
          <Button onClick={generate} disabled={!hasDoc || loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {data ? "Rebuild kit" : "Build my kit"}
          </Button>
        </div>
      </div>

      {/* Body */}
      {!hasDoc ? (
        <div className="rounded-2xl border bg-card shadow-sm">
          <NoDocumentNotice feature="The exam prep kit" onLoadSample={onLoadSample} />
        </div>
      ) : loading ? (
        <div className="flex h-[300px] flex-col items-center justify-center gap-4 rounded-2xl border bg-card shadow-sm">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="font-medium text-muted-foreground">Analysing exam-relevant topics…</p>
        </div>
      ) : data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Priority topics */}
          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <h4 className="mb-1 flex items-center gap-2 font-bold">
              <Flame className="h-4.5 w-4.5 text-amber-500" /> High-priority topics
            </h4>
            <p className="mb-5 text-xs text-muted-foreground">
              Ranked by how often they appear in your material
            </p>
            <div className="space-y-4">
              {data.topics.map((t) => (
                <div key={t.term}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-semibold">{t.term}</span>
                    <span className="text-xs font-bold text-primary">{t.weight}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-700"
                      style={{ width: `${Math.max(t.weight, 12)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {t.context}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Likely questions */}
          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <h4 className="mb-1 flex items-center gap-2 font-bold">
              <ClipboardList className="h-4.5 w-4.5 text-primary" /> Likely exam questions
            </h4>
            <p className="mb-4 text-xs text-muted-foreground">
              Tap a question to reveal the model answer
            </p>
            <Accordion type="single" collapsible className="w-full">
              {data.questions.map((q, i) => (
                <AccordionItem key={i} value={`q-${i}`}>
                  <AccordionTrigger className="text-left text-sm font-semibold leading-snug hover:no-underline">
                    <span className="flex items-center gap-2">
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-primary" />
                      {q.question}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                    <span className="mb-1 block font-bold text-foreground">Expected answer:</span>
                    {q.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          {/* Checklist */}
          <div className="rounded-2xl border bg-card p-6 shadow-sm lg:col-span-2">
            <div className="mb-1 flex items-center justify-between">
              <h4 className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4.5 w-4.5 text-primary" /> Revision checklist
              </h4>
              <span className="text-sm font-bold text-primary">
                {checked.size}/{data.checklist.length} done
              </span>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">
              An actionable plan generated from your document. Tick items as you revise
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {data.checklist.map((item, i) => (
                <label
                  key={i}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors hover:bg-muted/40"
                >
                  <Checkbox
                    checked={checked.has(i)}
                    onCheckedChange={() => toggleItem(i)}
                    className="mt-0.5"
                    aria-label={`Checklist item ${i + 1}`}
                  />
                  <span className={checked.has(i) ? "text-muted-foreground line-through" : ""}>
                    {item}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-[300px] flex-col items-center justify-center gap-3 rounded-2xl border bg-card text-center shadow-sm">
          <div className="rounded-2xl bg-muted p-4">
            <Target className="h-8 w-8 text-muted-foreground/60" />
          </div>
          <p className="font-medium">Build your exam prep kit</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            One click gives you priority topics with importance scores, probable exam
            questions with model answers, and a tickable revision plan.
          </p>
        </div>
      )}
    </div>
  );
}
