
import * as React from "react";
import { BookOpen, Loader2, Sparkles, Copy, CheckCircle2, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatStudyNotes, type StudyNotes } from "@/lib/ai";
import { useStudyStore } from "@/lib/study-store";
import { NoDocumentNotice } from "./upload-panel";
import { toast } from "@/hooks/use-toast";
import { downloadText } from "@/lib/utils";

/**
 * Study Notes: paste raw text / transcript → structured study guide.
 * `seed` lets the Lecture-Recording panel hand its transcript over.
 */
export function NotesPanel({
  seed,
  onLoadSample,
}: {
  seed: { text: string; title: string } | null;
  onLoadSample: () => void;
}) {
  const { docName, docText } = useStudyStore();
  const [raw, setRaw] = React.useState("");
  const [notes, setNotes] = React.useState<StudyNotes | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const seededFor = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (seed && seed.text && seededFor.current !== seed.text) {
      seededFor.current = seed.text;
      setRaw(seed.text);
      setNotes(null);
    }
  }, [seed]);

  const hasDoc = Boolean(docText);

  const generate = async () => {
    if (!raw.trim() || loading) return;
    setLoading(true);
    setNotes(null);
    const result = await formatStudyNotes(raw, docName ?? undefined);
    setNotes(result);
    setLoading(false);
  };

  const notesToPlain = () =>
    notes
      ? [
          notes.title,
          ...notes.sections.flatMap((s) => [`\n${s.heading.toUpperCase()}`, ...s.bullets.map((b) => `  • ${b.replace(/\*\*/g, "")}`), ""]),
        ].join("\n")
      : "";

  const copyNotes = async () => {
    if (!notes) return;
    await navigator.clipboard.writeText(notesToPlain());
    setCopied(true);
    toast({ title: "Study notes copied" });
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadNotes = () => {
    if (!notes) return;
    downloadText(
      `study-notes-${(docName ?? "notes").replace(/\.[a-z0-9]+$/i, "")}.txt`,
      `AI STUDY ASSISTANT
STUDY NOTES
Source: ${docName}
Generated: ${new Date().toLocaleString()}

${"=".repeat(56)}

${notesToPlain()}
`
    );
    toast({ title: "Study notes downloaded as .txt" });
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-semibold">Automated Study Notes</h3>
            <p className="text-sm text-muted-foreground">
              Turn raw text or a lecture transcript into a structured study guide
            </p>
          </div>
        </div>
        <Button onClick={generate} disabled={loading || !raw.trim()} className="gap-2">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Format study notes
        </Button>
      </div>

      {!hasDoc ? (
        <div className="rounded-2xl border bg-card shadow-sm">
          <NoDocumentNotice feature="Study notes" onLoadSample={onLoadSample} />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          {/* Source text */}
          <div className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b bg-muted/60 px-4 py-3">
              <h4 className="text-sm font-bold">Source Text</h4>
              {seed && raw === seed.text && (
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                  from lecture transcript
                </span>
              )}
            </div>
            <Textarea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="Paste raw notes or class text here… (Tip: upload a lecture recording on the Workspace tab and press '→ Study Notes')"
              className="custom-scrollbar min-h-[300px] resize-none flex-1 rounded-none border-0 bg-transparent p-4 text-sm leading-relaxed focus-visible:ring-0"
              aria-label="Source text for study notes"
            />
            <div className="border-t px-4 py-2 text-xs text-muted-foreground">
              {raw.trim() ? `${raw.trim().split(/\s+/).length.toLocaleString()} words` : "Waiting for input"}
            </div>
          </div>

          {/* Formatted output */}
          <div className="flex min-h-[300px] flex-col overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b bg-muted/60 px-4 py-3">
              <h4 className="text-sm font-bold">Formatted Study Guide</h4>
              {notes && (
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={downloadNotes} className="gap-1.5">
                    <FileDown className="h-3.5 w-3.5" />
                    .txt
                  </Button>
                  <Button variant="outline" size="sm" onClick={copyNotes} className="gap-1.5">
                    {copied ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy notes"}
                  </Button>
                </div>
              )}
            </div>
            <div className="custom-scrollbar flex-1 overflow-y-auto p-5">
              {loading ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3">
                  <Loader2 className="h-9 w-9 animate-spin text-primary" />
                  <p className="font-medium text-muted-foreground">
                    Restructuring your text into headings and bullets…
                  </p>
                </div>
              ) : notes ? (
                <div className="space-y-5">
                  <h3 className="border-b pb-2.5 text-lg font-bold">{notes.title}</h3>
                  {notes.sections.map((s, i) => (
                    <div key={i}>
                      <h4 className="mb-2 text-[15px] font-bold text-primary">
                        {i + 1}. {s.heading}
                      </h4>
                      <ul className="space-y-1.5">
                        {s.bullets.map((b, j) => (
                          <li key={j} className="flex items-start gap-2.5">
                            <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                            <span
                              className="flex-1 text-sm leading-relaxed text-muted-foreground"
                              dangerouslySetInnerHTML={{
                                __html: b
                                  .replaceAll("&", "&amp;")
                                  .replaceAll("<", "&lt;")
                                  .replace(/\*\*(.+?)\*\*/g, '<b class="text-foreground">$1</b>'),
                              }}
                            />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 text-center">
                  <div className="rounded-2xl bg-muted p-4">
                    <BookOpen className="h-8 w-8 text-muted-foreground/60" />
                  </div>
                  <p className="font-medium">Your formatted guide appears here</p>
                  <p className="max-w-xs text-sm text-muted-foreground">
                    Paste messy notes on the left, press <b>Format study notes</b>, and
                    get clean sections with bolded key terms.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
