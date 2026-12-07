
import * as React from "react";
import {
  MessageSquare,
  FileText,
  Layers,
  CheckSquare,
  Target,
  BookOpen,
  GraduationCap,
  Zap,
  ShieldCheck,
  Sparkles,
  Code2,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UploadPanel } from "./upload-panel";
import { ChatPanel } from "./chat-panel";
import { SummaryPanel } from "./summary-panel";
import { FlashcardsPanel } from "./flashcards-panel";
import { QuizPanel } from "./quiz-panel";
import { ExamPrepPanel } from "./exam-prep-panel";
import { NotesPanel } from "./notes-panel";
import { CodeVisualizerPanel } from "./code-visualizer-panel";
import { BackendStatus } from "./backend-status";
import { SavedDocuments } from "./saved-documents";
import { useStudyStore } from "@/lib/study-store";
import {
  SAMPLE_DOCUMENT,
  SAMPLE_DOCUMENT_NAME,
} from "@/lib/demo-document";

export function Workspace() {
  const setDocument = useStudyStore((s) => s.setDocument);
  const [notesSeed, setNotesSeed] = React.useState<{ text: string; title: string } | null>(null);
  const [activeTab, setActiveTab] = React.useState("chat");

  const loadSample = React.useCallback(() => {
    setDocument(SAMPLE_DOCUMENT_NAME, SAMPLE_DOCUMENT, true);
  }, [setDocument]);

  return (
    <div className="space-y-8">
      {/* Hero band */}
      <section className="relative overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="relative grid min-w-0 items-center gap-8 p-6 sm:p-12 lg:grid-cols-[1.35fr_1fr]">
          <div className="min-w-0">
            <Badge
              variant="outline"
              className="mb-4 gap-1.5 whitespace-normal border-primary/40 bg-primary/5 px-3 py-1.5 text-left text-primary leading-relaxed"
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              Full Stack Development Project · SDG 4 Quality Education
            </Badge>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Turn any study material into an{" "}
              <span className="text-primary">
                active learning session
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
              Upload notes or a lecture recording and the AI assistant builds chat Q&amp;A,
              summaries, flashcards, quizzes and an exam-prep kit grounded strictly in
              <em> your</em> material. Built with React &amp; Tailwind CSS.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button size="lg" className="gap-2" onClick={loadSample}>
                <Sparkles className="h-4.5 w-4.5" /> Try the sample chapter
              </Button>
              <span className="text-xs text-muted-foreground">
                works without an account · sign in to save documents &amp; sync progress
              </span>
            </div>
          </div>

          {/* Feature chips art */}
          <div className="relative hidden justify-self-center lg:block" aria-hidden="true">
            <div className="animate-gentle-float grid grid-cols-2 gap-3">
              {[
                { icon: MessageSquare, label: "AI Chat Q&A" },
                { icon: FileText, label: "Smart Summaries" },
                { icon: Layers, label: "Flashcards" },
                { icon: CheckSquare, label: "Practice Quiz" },
                { icon: Target, label: "Exam Prep Kit" },
                { icon: Code2, label: "Code Visualizer" },
              ].map(({ icon: Icon, label }, i) => (
                <div
                  key={label}
                  className={`flex items-center gap-2.5 rounded-2xl border bg-background/80 px-4 py-3.5 shadow-sm backdrop-blur ${
                    i % 2 === 1 ? "translate-y-5" : ""
                  }`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <span className="text-sm font-semibold">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <BackendStatus />

      {/* Upload section */}
      <UploadPanel
        onSeedNotes={(text, title) => setNotesSeed({ text, title })}
        onGoToTab={() => setActiveTab("notes")}
      />

      <SavedDocuments />

      {/* Study tools */}
      <section className="min-w-0 rounded-3xl border bg-card shadow-sm">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full p-4 sm:p-6">
          <TabsList className="mb-6 flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl bg-muted/70 p-1.5">
            <TabsTrigger value="chat" className="gap-1.5 rounded-xl px-3.5 py-2.5">
              <MessageSquare className="h-4 w-4" /> Chat
            </TabsTrigger>
            <TabsTrigger value="summary" className="gap-1.5 rounded-xl px-3.5 py-2.5">
              <FileText className="h-4 w-4" /> Summaries
            </TabsTrigger>
            <TabsTrigger value="flashcards" className="gap-1.5 rounded-xl px-3.5 py-2.5">
              <Layers className="h-4 w-4" /> Flashcards
            </TabsTrigger>
            <TabsTrigger value="quiz" className="gap-1.5 rounded-xl px-3.5 py-2.5">
              <CheckSquare className="h-4 w-4" /> Quiz
            </TabsTrigger>
            <TabsTrigger value="examprep" className="gap-1.5 rounded-xl px-3.5 py-2.5">
              <Target className="h-4 w-4" /> Exam Prep
            </TabsTrigger>
            <TabsTrigger value="notes" className="gap-1.5 rounded-xl px-3.5 py-2.5">
              <BookOpen className="h-4 w-4" /> Study Notes
            </TabsTrigger>
            <TabsTrigger value="code" className="gap-1.5 rounded-xl px-3.5 py-2.5">
              <Code2 className="h-4 w-4" /> Code Visualizer
            </TabsTrigger>
          </TabsList>

          <TabsContent value="chat">
            <ChatPanel onLoadSample={loadSample} />
          </TabsContent>
          <TabsContent value="summary">
            <SummaryPanel onLoadSample={loadSample} />
          </TabsContent>
          <TabsContent value="flashcards">
            <FlashcardsPanel onLoadSample={loadSample} />
          </TabsContent>
          <TabsContent value="quiz">
            <QuizPanel onLoadSample={loadSample} />
          </TabsContent>
          <TabsContent value="examprep">
            <ExamPrepPanel onLoadSample={loadSample} />
          </TabsContent>
          <TabsContent value="notes">
            <NotesPanel seed={notesSeed} onLoadSample={loadSample} />
          </TabsContent>
          <TabsContent value="code">
            <CodeVisualizerPanel />
          </TabsContent>
        </Tabs>
      </section>

      {/* Trust strip */}
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Zap,
            title: "Grounded answers",
            text: "Every response is tied to your uploaded material, not generic web content.",
          },
          {
            icon: ShieldCheck,
            title: "Privacy by design",
            text: "Nothing leaves your browser: notes, transcripts and progress stay on this device.",
          },
          {
            icon: GraduationCap,
            title: "SDG 4 · Quality Education",
            text: "Free, inclusive study support that works on low-end devices and slow networks.",
          },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl border bg-card p-5 shadow-sm">
            <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="h-4.5 w-4.5" />
            </span>
            <h3 className="font-bold">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
