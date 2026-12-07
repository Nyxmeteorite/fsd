
import * as React from "react";
import {
  UploadCloud,
  FileText,
  Loader2,
  CheckCircle2,
  Info,
  Sparkles,
  Trash2,
  Speaker,
  Volume2,
  FileCheck2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "@/hooks/use-toast";
import { useStudyStore } from "@/lib/study-store";
import { api, getToken } from "@/lib/api";
import {
  SAMPLE_DOCUMENT,
  SAMPLE_DOCUMENT_NAME,
  MOCK_TRANSCRIPT,
} from "@/lib/demo-document";
import { TtsButton } from "./tts-button";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Shared "no document" notice used by every study tab                       */
/* -------------------------------------------------------------------------- */
export function NoDocumentNotice({
  feature,
  onLoadSample,
}: {
  feature: string;
  onLoadSample: () => void;
}) {
  return (
    <div className="flex h-full min-h-[380px] flex-col items-center justify-center gap-4 text-center">
      <div className="rounded-2xl bg-muted p-5">
        <FileText className="h-10 w-10 text-muted-foreground/60" />
      </div>
      <div>
        <p className="text-lg font-semibold">No study material loaded yet</p>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {feature} works on the document you upload. Load the built-in sample
          chapter to try it instantly.
        </p>
      </div>
      <Button onClick={onLoadSample} className="gap-2">
        <Sparkles className="h-4 w-4" /> Load sample document
      </Button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Upload panel                                                              */
/* -------------------------------------------------------------------------- */

type Status = "idle" | "loading" | "success" | "error";

export function UploadPanel({
  onSeedNotes,
  onGoToTab,
}: {
  onSeedNotes: (text: string, title: string) => void;
  onGoToTab: (tab: string) => void;
}) {
  const { docName, docText, isSample, setDocument, clearDocument } = useStudyStore();

  const [status, setStatus] = React.useState<Status>("idle");
  const [message, setMessage] = React.useState("");
  const [dragActive, setDragActive] = React.useState(false);

  // Audio state
  const [audioName, setAudioName] = React.useState<string | null>(null);
  const [audioStatus, setAudioStatus] = React.useState<Status>("idle");
  const [transcript, setTranscript] = React.useState("");

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const audioInputRef = React.useRef<HTMLInputElement>(null);

  const loadSample = React.useCallback(() => {
    setDocument(SAMPLE_DOCUMENT_NAME, SAMPLE_DOCUMENT, true);
    setStatus("success");
    setMessage(`Sample chapter loaded: "${SAMPLE_DOCUMENT_NAME}". Every feature below is now live.`);
    toast({
      title: "Sample document ready",
      description: "Chat, summaries, flashcards, quiz and exam prep now work on this chapter.",
    });
  }, [setDocument, toast]);

  const processFile = React.useCallback(
    async (file: File) => {
      if (!file) return;
      setStatus("loading");
      setMessage("");

      const isText = /\.(txt|md)$/i.test(file.name);

      if (isText) {
        // Real client-side reading for .txt / .md files
        const reader = new FileReader();
        reader.onload = () => {
          const text = String(reader.result ?? "");
          if (text.trim().length < 120) {
            setStatus("error");
            setMessage("That file seems too short to study from. Try a document with at least a few paragraphs.");
            return;
          }
          setDocument(file.name, text, false);
          setStatus("success");
          setMessage(`Document indexed: "${file.name}". All study tools are now active.`);
          toast({
            title: "Document ready",
            description: `${file.name} loaded. Chat, summary, flashcards and quiz are live.`,
          });
        };
        reader.onerror = () => {
          setStatus("error");
          setMessage("Could not read that file. Please try again.");
        };
        reader.readAsText(file);
      } else {
        // PDF / DOCX: the text is extracted by the backend
        if (!getToken()) {
          setStatus("error");
          setMessage("Sign in to upload PDF and Word files: their text is extracted on the server. (.txt and .md files work without an account.)");
          return;
        }
        try {
          const r = await api.extract(file);
          setDocument(r.name, r.text, false);
          setStatus("success");
          setMessage(
            `Document indexed: "${r.name}" (${r.words.toLocaleString()} words).${r.truncated ? " It was very long, so only the first part was kept." : ""} All study tools are now active.`
          );
          toast({ title: "Document ready", description: `${r.name} was read successfully and saved to your account.` });
        } catch (err) {
          setStatus("error");
          setMessage(err instanceof Error ? err.message : "Could not read that file.");
        }
      }
    },
    [setDocument, toast]
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const processAudio = React.useCallback(
    async (file: File) => {
      if (!file) return;
      setAudioName(file.name);
      setAudioStatus("loading");
      setTranscript("");
      await new Promise((r) => setTimeout(r, 1800));
      setAudioStatus("success");
      setTranscript(MOCK_TRANSCRIPT);
      toast({
        title: "Transcription complete",
        description: "A realistic sample transcript is shown and ready for the study tools.",
      });
    },
    [toast]
  );

  const onAudioDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processAudio(file);
  };

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Document upload */}
      <div className="flex flex-col rounded-3xl border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-5 w-5" />
            </span>
            Document Upload
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={loadSample}
            className="gap-1.5 text-primary"
          >
            <Sparkles className="h-4 w-4" /> Sample
          </Button>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-label="Upload a study document"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          className={cn(
            "relative flex flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition-all",
            dragActive
              ? "scale-[1.01] border-primary bg-primary/5"
              : "border-border hover:border-primary/50 hover:bg-muted/50"
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.pdf,.doc,.docx"
            className="hidden"
            onChange={(e) => processFile(e.target.files?.[0] as File)}
          />
          {status === "loading" ? (
            <>
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <p className="mt-4 font-semibold">Processing document…</p>
              <p className="mt-1 text-sm text-muted-foreground">Indexing content for AI study tools</p>
            </>
          ) : (
            <>
              <div
                className={cn(
                  "mb-4 flex h-16 w-16 items-center justify-center rounded-full",
                  docName ? "bg-primary/15" : "bg-muted"
                )}
              >
                {docName ? (
                  <FileCheck2 className="h-8 w-8 text-primary" />
                ) : (
                  <UploadCloud className="h-8 w-8 text-muted-foreground" />
                )}
              </div>
              <h3 className="text-base font-bold">
                {docName ? `Loaded: ${docName}` : "Upload your study material"}
              </h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Drag &amp; drop a file, or click to browse (.txt, .md, .pdf, .docx)
              </p>
            </>
          )}
        </div>

        {status === "success" && docText && (
          <Alert className="mt-4 border-primary/30 bg-primary/5">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            <AlertTitle className="text-sm">Ready to study</AlertTitle>
            <AlertDescription className="text-xs leading-relaxed">
              {message}
            </AlertDescription>
          </Alert>
        )}
        {status === "error" && (
          <Alert variant="destructive" className="mt-4">
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">{message}</AlertDescription>
          </Alert>
        )}

        {docName && (
          <div className="mt-3 flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium">
                <FileText className="h-3 w-3" /> {docText?.split(/\s+/).length.toLocaleString()} words
              </span>
              {isSample && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 font-medium text-amber-600 dark:text-amber-400">
                  sample content
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearDocument();
                setStatus("idle");
                setMessage("");
              }}
              className="gap-1.5 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
          </div>
        )}
      </div>

      {/* Lecture recording */}
      <div className="flex flex-col rounded-3xl border bg-card p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Speaker className="h-5 w-5" />
          </span>
          Lecture Recording
        </h2>

        <div
          role="button"
          tabIndex={0}
          aria-label="Upload a lecture audio recording"
          onClick={() => audioInputRef.current?.click()}
          onKeyDown={(e) => e.key === "Enter" && audioInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onAudioDrop}
          className={cn(
            "relative flex flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition-all",
            dragActive
              ? "scale-[1.01] border-primary bg-primary/5"
              : "border-border hover:border-primary/50 hover:bg-muted/50"
          )}
        >
          <input
            ref={audioInputRef}
            type="file"
            accept=".mp3,.wav,.m4a,audio/*"
            className="hidden"
            onChange={(e) => processAudio(e.target.files?.[0] as File)}
          />
          {audioStatus === "loading" ? (
            <>
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <p className="mt-4 font-semibold">Transcribing lecture…</p>
              <p className="mt-1 text-sm text-muted-foreground">Speech-to-text engine working</p>
            </>
          ) : (
            <>
              <div
                className={cn(
                  "mb-4 flex h-16 w-16 items-center justify-center rounded-full",
                  audioName ? "bg-primary/15" : "bg-muted"
                )}
              >
                <Volume2 className={cn("h-8 w-8", audioName ? "text-primary" : "text-muted-foreground")} />
              </div>
              <h3 className="text-base font-bold">
                {audioName ? `Uploaded: ${audioName}` : "Upload audio recording"}
              </h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Drag &amp; drop your lecture audio (.mp3, .wav, .m4a) to get an instant transcript
              </p>
            </>
          )}
        </div>

        {transcript && (
          <div className="mt-4 flex-1">
            <div className="flex items-center justify-between rounded-t-xl border bg-muted/60 px-4 py-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Transcript
              </h4>
              <div className="flex items-center gap-2">
                <TtsButton text={transcript} label="Read" />
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-1.5 text-primary"
                  onClick={() => {
                    onSeedNotes(transcript, "Lecture 12: Effective Study Habits");
                    onGoToTab("notes");
                    toast({
                      title: "Transcript sent to Study Notes",
                      description: "Open the Study Notes tab and click Format Study Notes.",
                    });
                  }}
                >
                  → Study Notes
                </Button>
              </div>
            </div>
            <div className="custom-scrollbar max-h-[168px] overflow-y-auto rounded-b-xl border border-t-0 bg-card p-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {transcript}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
