
import * as React from "react";
import { MessageSquare, Send, Loader2, BookOpen, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { answerFromDocument } from "@/lib/ai";
import { useStudyStore } from "@/lib/study-store";
import { NoDocumentNotice } from "./upload-panel";
import { RichText } from "./rich-text";
import { cn } from "@/lib/utils";

interface Message {
  sender: "user" | "ai";
  text: string;
  streaming?: boolean;
}

const SUGGESTIONS = [
  "Summarise this document",
  "What are the key concepts?",
  "What is full stack development?",
  "Explain the three layers of a web application",
];

export function ChatPanel({ onLoadSample }: { onLoadSample: () => void }) {
  const { docName, docText } = useStudyStore();
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);
  const scrollBoxRef = React.useRef<HTMLDivElement>(null);
  const timersRef = React.useRef<number[]>([]);

  const hasDoc = Boolean(docText);

  React.useEffect(() => {
    const box = scrollBoxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages, busy]);

  React.useEffect(
    () => () => {
      timersRef.current.forEach((t) => window.clearInterval(t));
    },
    []
  );

  const streamAnswer = (full: string) => {
    const words = full.split(" ");
    setMessages((prev) => [...prev, { sender: "ai", text: "", streaming: true }]);
    let i = 0;
    const interval = window.setInterval(() => {
      i += 2;
      const chunk = words.slice(0, i).join(" ");
      setMessages((prev) => {
        const copy = [...prev];
        const last = copy[copy.length - 1];
        if (last?.sender === "ai") {
          copy[copy.length - 1] = { ...last, text: chunk, streaming: i < words.length };
        }
        return copy;
      });
      if (i >= words.length) {
        window.clearInterval(interval);
        setBusy(false);
      }
    }, 38);
    timersRef.current.push(interval);
  };

  const submit = async (e?: React.FormEvent, preset?: string) => {
    e?.preventDefault();
    const question = (preset ?? input).trim();
    if (!question || busy || !docText) return;

    setInput("");
    setMessages((prev) => [...prev, { sender: "user", text: question }]);
    setBusy(true);
    const answer = await answerFromDocument(docText, question);
    streamAnswer(answer);
  };

  const resetChat = () => {
    timersRef.current.forEach((t) => window.clearInterval(t));
    setMessages([]);
    setBusy(false);
  };

  return (
    <div className="flex h-[560px] flex-col overflow-hidden rounded-2xl border bg-muted/30">
      {/* Chat header */}
      <div className="flex items-center justify-between border-b bg-card px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MessageSquare className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-sm font-semibold">Chat with your document</p>
            <p className="text-xs text-muted-foreground">
              {docName ? (
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3 w-3" /> Grounded in {docName}
                </span>
              ) : (
                "Answers come strictly from your material (RAG)"
              )}
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" onClick={resetChat} className="gap-1.5 text-muted-foreground">
            <RotateCcw className="h-3.5 w-3.5" /> Clear
          </Button>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollBoxRef} className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
        {!hasDoc ? (
          <NoDocumentNotice feature="Chat" onLoadSample={onLoadSample} />
        ) : (
          <>
            {messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <div className="rounded-2xl bg-card p-4 shadow-sm">
                  <MessageSquare className="h-8 w-8 text-primary/60" />
                </div>
                <p className="font-medium">Ask anything about your material…</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  I answer only from the document you uploaded, so every answer stays
                  relevant to your syllabus.
                </p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={cn("flex", msg.sender === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4.5 py-3.5 shadow-sm sm:max-w-[78%]",
                    msg.sender === "user"
                      ? "rounded-br-sm bg-primary text-primary-foreground"
                      : "rounded-bl-sm border bg-card"
                  )}
                >
                  {msg.sender === "user" ? (
                    <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed">{msg.text}</p>
                  ) : (
                    <RichText text={msg.text} />
                  )}
                  {msg.streaming && <span className="ml-1 inline-block animate-pulse">▍</span>}
                </div>
              </div>
            ))}

            {busy && messages[messages.length - 1]?.sender === "user" && (
              <div className="flex justify-start">
                <div className="flex items-center gap-3 rounded-2xl rounded-bl-sm border bg-card px-5 py-4 shadow-sm">
                  <div className="flex gap-1.5">
                    <span className="typing-dot bg-primary/70" />
                    <span className="typing-dot bg-primary/70" />
                    <span className="typing-dot bg-primary/70" />
                  </div>
                  <span className="text-sm font-medium text-muted-foreground">Thinking…</span>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={endRef} />
      </div>

      {/* Suggestions + input */}
      {hasDoc && (
        <div className="border-t bg-card">
          <div className="custom-scrollbar flex gap-2 overflow-x-auto px-5 pt-3">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={(e) => submit(e, s)}
                disabled={busy}
                className="shrink-0 rounded-full border bg-muted/40 px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="relative flex items-center p-4">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about the document…"
              aria-label="Ask a question about your document"
              disabled={busy}
              className="w-full rounded-full border bg-background py-3.5 pl-5 pr-14 text-sm shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            <Button
              type="submit"
              size="icon"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="absolute right-6 h-10 w-10 rounded-full"
            >
              {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Send className="h-4.5 w-4.5" />}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
