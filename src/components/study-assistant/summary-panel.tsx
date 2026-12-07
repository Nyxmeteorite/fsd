
import * as React from "react";
import { FileText, Loader2, Copy, CheckCircle2, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateSummary, type SummaryMode } from "@/lib/ai";
import { useStudyStore } from "@/lib/study-store";
import { NoDocumentNotice } from "./upload-panel";
import { RichText } from "./rich-text";
import { TtsButton } from "./tts-button";
import { toast } from "@/hooks/use-toast";
import { cn, downloadText } from "@/lib/utils";

const MODES: { id: SummaryMode; label: string; hint: string }[] = [
  { id: "quick", label: "5-Minute Summary", hint: "Quick revision before class" },
  { id: "detailed", label: "10-Minute Deep Dive", hint: "Full context with key terms" },
  { id: "exam", label: "Exam Cheat Sheet", hint: "Definitions + rapid-fire facts" },
];

export function SummaryPanel({ onLoadSample }: { onLoadSample: () => void }) {
  const { docName, docText } = useStudyStore();
  const [mode, setMode] = React.useState<SummaryMode | null>(null);
  const [output, setOutput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const hasDoc = Boolean(docText);

  const run = async (m: SummaryMode) => {
    if (!docText || loading) return;
    setMode(m);
    setLoading(true);
    setOutput("");
    const result = await generateSummary(docText, m);
    setOutput(result);
    setLoading(false);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    toast({ title: "Summary copied to clipboard" });
    setTimeout(() => setCopied(false), 1800);
  };

  const download = () => {
    const depth = MODES.find((m) => m.id === mode)?.label ?? "Summary";
    downloadText(
      `summary-${(docName ?? "document").replace(/\.[a-z0-9]+$/i, "")}-${mode}.txt`,
      `AI STUDY ASSISTANT
${depth}
Source: ${docName}
Generated: ${new Date().toLocaleString()}

${"=".repeat(56)}

${output}
`
    );
    toast({ title: "Summary downloaded as .txt" });
  };

  return (
    <div className="space-y-6">
      {/* Mode selector */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-semibold">Generate Summary</h3>
            <p className="text-sm text-muted-foreground">
              Choose the depth of your study guide
            </p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-3" role="tablist" aria-label="Summary depth">
          {MODES.map((m) => (
            <button
              key={m.id}
              role="tab"
              aria-selected={mode === m.id}
              disabled={loading || !hasDoc}
              onClick={() => run(m.id)}
              className={cn(
                "rounded-xl border px-4 py-3.5 text-left transition-all disabled:opacity-50",
                mode === m.id
                  ? "border-primary bg-primary/10 shadow-sm"
                  : "bg-background hover:border-primary/40 hover:bg-muted/50"
              )}
            >
              <span className="block text-sm font-bold">{m.label}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{m.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Output */}
      <div className="min-h-[300px] rounded-2xl border bg-card shadow-sm">
        {!hasDoc ? (
          <NoDocumentNotice feature="Smart summaries" onLoadSample={onLoadSample} />
        ) : loading ? (
          <div className="flex h-[300px] flex-col items-center justify-center gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="font-medium text-muted-foreground">Reading your document and building the summary…</p>
          </div>
        ) : output ? (
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <FileText className="h-3.5 w-3.5" />
                {docName}
              </span>
              <div className="flex items-center gap-2">
                <TtsButton text={output.replace(/[#*•_]/g, "")} label="Listen" />
                <Button variant="outline" size="sm" onClick={download} className="gap-1.5">
                  <FileDown className="h-3.5 w-3.5" />
                  .txt
                </Button>
                <Button variant="outline" size="sm" onClick={copy} className="gap-1.5">
                  {copied ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
            <RichText text={output} />
          </div>
        ) : (
          <div className="flex h-[300px] flex-col items-center justify-center gap-3 text-center">
            <div className="rounded-2xl bg-muted p-4">
              <FileText className="h-8 w-8 text-muted-foreground/60" />
            </div>
            <p className="font-medium">Pick a summary style above</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              The AI reads your uploaded material and builds revision-ready notes at
              three depths, from a lightning overview to a last-minute cheat sheet.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
