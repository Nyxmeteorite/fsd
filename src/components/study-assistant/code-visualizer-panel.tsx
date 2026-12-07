import * as React from "react";
import {
  Code2,
  Copy,
  FileDown,
  Eraser,
  ChevronLeft,
  ChevronRight,
  Terminal,
  TriangleAlert,
  Sparkles,
  Variable,
  Keyboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { cn, downloadText } from "@/lib/utils";
import { useStudyStore } from "@/lib/study-store";
import {
  analyzeCode,
  explanationToText,
  LANG_LABEL,
  type Lang,
  type LineInfo,
  type LineKind,
  type VarView,
} from "@/lib/code-visualizer";
import { CODE_SAMPLES } from "@/lib/code-samples";

const LINE_H = 24; // px, must match leading-6
const PAD_Y = 8;

const KIND_STYLE: Record<LineKind, { bar: string; chip: string; label: string }> = {
  declare: { bar: "bg-sky-500", chip: "bg-sky-500/15 text-sky-700 dark:text-sky-300", label: "Variable" },
  assign: { bar: "bg-sky-500", chip: "bg-sky-500/15 text-sky-700 dark:text-sky-300", label: "Variable" },
  input: { bar: "bg-pink-500", chip: "bg-pink-500/15 text-pink-700 dark:text-pink-300", label: "Input" },
  output: { bar: "bg-emerald-500", chip: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300", label: "Output" },
  condition: { bar: "bg-amber-500", chip: "bg-amber-500/15 text-amber-800 dark:text-amber-300", label: "Decision" },
  loop: { bar: "bg-violet-500", chip: "bg-violet-500/15 text-violet-700 dark:text-violet-300", label: "Loop" },
  function: { bar: "bg-indigo-500", chip: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300", label: "Function" },
  class: { bar: "bg-indigo-500", chip: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300", label: "Class" },
  return: { bar: "bg-rose-500", chip: "bg-rose-500/15 text-rose-700 dark:text-rose-300", label: "Return" },
  call: { bar: "bg-cyan-500", chip: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300", label: "Call" },
  control: { bar: "bg-orange-500", chip: "bg-orange-500/15 text-orange-700 dark:text-orange-300", label: "Flow" },
  import: { bar: "bg-slate-400", chip: "bg-slate-500/15 text-slate-700 dark:text-slate-300", label: "Import" },
  end: { bar: "bg-slate-300 dark:bg-slate-600", chip: "bg-muted text-muted-foreground", label: "Block" },
  comment: { bar: "bg-slate-300 dark:bg-slate-600", chip: "bg-muted text-muted-foreground", label: "Comment" },
  other: { bar: "bg-slate-400", chip: "bg-muted text-muted-foreground", label: "Statement" },
  blank: { bar: "bg-transparent", chip: "", label: "" },
};

/** Renders `backtick` segments as inline code. */
function RichExplain({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("`") && p.endsWith("`") && p.length > 2 ? (
          <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">
            {p.slice(1, -1)}
          </code>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        )
      )}
    </>
  );
}

function VarTable({ vars, scope }: { vars: VarView[]; scope: string }) {
  if (!vars.length) {
    return <p className="text-xs text-muted-foreground">No variables exist yet at this point ({scope}).</p>;
  }
  return (
    <div className="overflow-hidden rounded-lg border bg-background">
      <div className="flex items-center justify-between border-b bg-muted/50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Variable className="h-3.5 w-3.5" /> Memory · {scope}
        </span>
      </div>
      <table className="w-full text-left text-[13px]">
        <tbody>
          {vars.map((v) => (
            <tr key={v.name} className={cn("border-b last:border-0", v.changed && "bg-primary/10")}>
              <td className="w-1/4 px-3 py-1.5 font-mono font-semibold">
                {v.name}
                {v.changed && <span className="ml-1.5 rounded bg-primary px-1 py-px align-middle text-[9px] font-bold uppercase text-primary-foreground">now</span>}
              </td>
              <td className="px-3 py-1.5 font-mono">
                {v.value}
                {v.note && <span className="ml-2 font-sans text-[11px] text-muted-foreground">({v.note})</span>}
              </td>
              <td className="w-20 px-3 py-1.5 text-right text-[11px] text-muted-foreground">{v.type}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function execBadge(l: LineInfo): { text: string; cls: string } | null {
  switch (l.exec) {
    case "skipped":
      return { text: "skipped", cls: "bg-muted text-muted-foreground" };
    case "maybe":
      return { text: "may run", cls: "bg-amber-500/15 text-amber-800 dark:text-amber-300" };
    case "deferred":
      return { text: "when called", cls: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" };
    case "runs":
      return l.runCount > 1 ? { text: `ran ×${l.runCount}`, cls: "bg-violet-500/15 text-violet-700 dark:text-violet-300" } : null;
    default:
      return null;
  }
}

const EXEC_HELP: Record<string, string> = {
  skipped: "This line is skipped in this run: an earlier condition decided it should not execute (or it comes after a return / break).",
  maybe: "Whether this line runs depends on something that is not known in advance (like what the user types), so no values are shown for it.",
  deferred: "This line is inside a function that is never called in this program, so it is explained but not executed.",
};

export function CodeVisualizerPanel() {
  const [code, setCode] = React.useState(CODE_SAMPLES[0].code);
  const [langChoice, setLangChoice] = React.useState<"auto" | Lang>("auto");
  const [active, setActive] = React.useState<number | null>(null);
  const [iter, setIter] = React.useState(0);
  const [consoleMode, setConsoleMode] = React.useState<"upto" | "all">("upto");

  const deferredCode = React.useDeferredValue(code);
  const analysis = React.useMemo(
    () => analyzeCode(deferredCode, langChoice === "auto" ? undefined : langChoice),
    [deferredCode, langChoice]
  );

  const recordCodeSession = useStudyStore((s) => s.recordCodeSession);
  const used = React.useRef(false);
  const markUsed = () => {
    if (!used.current) {
      used.current = true;
      recordCodeSession();
    }
  };

  const taRef = React.useRef<HTMLTextAreaElement>(null);
  const edScrollRef = React.useRef<HTMLDivElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const rowRefs = React.useRef<(HTMLDivElement | null)[]>([]);

  const lines = analysis.lines;
  const act: LineInfo | null = active !== null && lines[active] ? lines[active] : null;
  const visit = act && act.visits.length ? act.visits[Math.min(iter, act.visits.length - 1)] : null;
  const rawLines = React.useMemo(() => code.split("\n"), [code]);
  const hasCode = rawLines.some((l) => l.trim());
  const maxLen = Math.max(36, ...rawLines.map((l) => l.replace(/\t/g, "    ").length)) + 2;

  /* ---- keep list / editor scrolled to the active line ---- */
  const scrollListTo = (idx: number) => {
    const c = listRef.current;
    const el = rowRefs.current[idx];
    if (!c || !el) return;
    if (el.offsetTop < c.scrollTop) c.scrollTop = Math.max(0, el.offsetTop - 8);
    else if (el.offsetTop + el.offsetHeight > c.scrollTop + c.clientHeight) c.scrollTop = el.offsetTop + el.offsetHeight - c.clientHeight + 8;
  };
  const scrollEditorTo = (idx: number) => {
    const c = edScrollRef.current;
    if (!c) return;
    const top = PAD_Y + idx * LINE_H;
    if (top < c.scrollTop) c.scrollTop = Math.max(0, top - LINE_H);
    else if (top + LINE_H > c.scrollTop + c.clientHeight) c.scrollTop = top + LINE_H - c.clientHeight + LINE_H;
  };
  React.useEffect(() => {
    if (active !== null) scrollListTo(active);
  }, [active]);

  const selectLine = (idx: number, moveCaret: boolean) => {
    setActive(idx);
    setIter(0);
    if (moveCaret) {
      const ta = taRef.current;
      const ls = code.split("\n");
      let off = 0;
      for (let k = 0; k < idx; k++) off += ls[k].length + 1;
      if (ta) ta.setSelectionRange(off, off + (ls[idx]?.length ?? 0));
      scrollEditorTo(idx);
    }
  };

  const syncCaret = () => {
    const ta = taRef.current;
    if (!ta) return;
    const idx = ta.value.slice(0, ta.selectionStart).split("\n").length - 1;
    setActive((prev) => {
      if (prev !== idx) setIter(0);
      return idx;
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    if (e.key === "Tab" && e.shiftKey) {
      // dedent the current line by up to 4 spaces
      e.preventDefault();
      const pos = ta.selectionStart;
      const lineStart = ta.value.lastIndexOf("\n", pos - 1) + 1;
      const lead = /^ {1,4}/.exec(ta.value.slice(lineStart))?.[0].length ?? 0;
      if (lead) {
        ta.setRangeText("", lineStart, lineStart + lead, "preserve");
        ta.setSelectionRange(Math.max(lineStart, pos - lead), Math.max(lineStart, pos - lead));
        setCode(ta.value);
        requestAnimationFrame(syncCaret);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      ta.setRangeText("    ", ta.selectionStart, ta.selectionEnd, "end");
      setCode(ta.value);
      markUsed();
    } else if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const before = ta.value.slice(0, ta.selectionStart);
      const lineStart = before.lastIndexOf("\n") + 1;
      const cur = before.slice(lineStart);
      const indent = /^[ \t]*/.exec(cur)![0];
      const extra = /[:{(\[]\s*$/.test(cur) ? "    " : "";
      ta.setRangeText("\n" + indent + extra, ta.selectionStart, ta.selectionEnd, "end");
      setCode(ta.value);
      markUsed();
      requestAnimationFrame(syncCaret);
    }
  };

  /* ---- stepping ---- */
  const stepLine = (dir: 1 | -1) => {
    const real = lines.map((l, i) => ({ l, i })).filter(({ l }) => l.kind !== "blank");
    if (!real.length) return;
    markUsed();
    if (active === null) return selectLine(real[dir === 1 ? 0 : real.length - 1].i, true);
    const pos = real.findIndex(({ i }) => i >= active);
    let nextPos = dir === 1 ? (real[pos]?.i === active ? pos + 1 : pos) : pos - 1;
    nextPos = Math.max(0, Math.min(real.length - 1, nextPos < 0 ? 0 : nextPos));
    selectLine(real[nextPos].i, true);
  };

  /* ---- console output ---- */
  const uptoSeq = React.useMemo(() => {
    if (consoleMode === "all" || active === null || !act) return Infinity;
    if (visit) return visit.seq;
    let m = 0;
    for (let k = 0; k < active; k++) for (const v of lines[k].visits) m = Math.max(m, v.seq);
    return m;
  }, [consoleMode, active, act, visit, lines]);
  const shownOut = analysis.events.filter((e) => e.seq <= uptoSeq).map((e) => e.text).join("");

  /* ---- actions ---- */
  const loadSample = (id: string) => {
    const s = CODE_SAMPLES.find((x) => x.id === id);
    if (!s) return;
    markUsed();
    setCode(s.code);
    setLangChoice("auto");
    setActive(null);
    setIter(0);
  };
  const clearAll = () => {
    setCode("");
    setActive(null);
    setIter(0);
    taRef.current?.focus();
  };
  const copyExplain = async () => {
    await navigator.clipboard.writeText(explanationToText(analysis));
    toast({ title: "Explanation copied to clipboard" });
  };
  const download = () => {
    downloadText(`code-walkthrough-${analysis.lang}.txt`, explanationToText(analysis));
    toast({ title: "Walk-through downloaded as .txt" });
  };

  const st = analysis.stats;
  const gutterW = String(rawLines.length).length * 9 + 26;

  return (
    <div className="space-y-6">
      {/* Header + controls */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Code2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-semibold">Smart Code Visualizer</h3>
              <p className="text-sm text-muted-foreground">
                Type or paste code: every line is explained in plain English, with the values it creates.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="cv-lang">
              Language
            </label>
            <select
              id="cv-lang"
              value={langChoice}
              onChange={(e) => setLangChoice(e.target.value as "auto" | Lang)}
              className="h-9 rounded-md border bg-background px-3 text-sm font-medium shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <option value="auto">Auto-detect{langChoice === "auto" ? ` (${LANG_LABEL[analysis.lang]})` : ""}</option>
              {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
                <option key={l} value={l}>
                  {LANG_LABEL[l]}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" onClick={copyExplain} disabled={!hasCode} className="gap-1.5">
              <Copy className="h-3.5 w-3.5" /> Copy
            </Button>
            <Button variant="outline" size="sm" onClick={download} disabled={!hasCode} className="gap-1.5">
              <FileDown className="h-3.5 w-3.5" /> .txt
            </Button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Try an example</span>
          {CODE_SAMPLES.map((s) => (
            <button
              key={s.id}
              onClick={() => loadSample(s.id)}
              className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-semibold transition-colors hover:border-primary/50 hover:bg-primary/5"
            >
              <Sparkles className="h-3 w-3 text-primary" /> {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        {/* LEFT: editor + console */}
        <div className="min-w-0 space-y-6">
          <div className="rounded-2xl border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                Your code
                {hasCode && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                    {LANG_LABEL[analysis.lang]}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" className="h-8 gap-1 px-2" onClick={() => stepLine(-1)} disabled={!hasCode} aria-label="Previous line">
                  <ChevronLeft className="h-4 w-4" /> Prev
                </Button>
                <Button variant="outline" size="sm" className="h-8 gap-1 px-2.5" onClick={() => stepLine(1)} disabled={!hasCode} aria-label="Next line">
                  Next line <ChevronRight className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" className="h-8 gap-1 px-2" onClick={clearAll} disabled={!hasCode}>
                  <Eraser className="h-3.5 w-3.5" /> Clear
                </Button>
              </div>
            </div>

            <div ref={edScrollRef} className="relative max-h-[26rem] min-h-[14rem] overflow-auto rounded-b-2xl bg-muted/20 font-mono text-[13px] leading-6">
              <div className="relative flex min-w-max" style={{ height: rawLines.length * LINE_H + PAD_Y * 2 }}>
                {/* active line band */}
                {active !== null && active < rawLines.length && (
                  <div className="pointer-events-none absolute inset-x-0 bg-primary/10" style={{ top: PAD_Y + active * LINE_H, height: LINE_H }} />
                )}
                {/* gutter */}
                <div className="relative z-10 shrink-0 select-none border-r bg-muted/40 text-right text-muted-foreground" style={{ width: gutterW, paddingTop: PAD_Y }} aria-hidden="true">
                  {rawLines.map((_, i) => {
                    const info = lines[i];
                    const k = info ? KIND_STYLE[info.kind] : null;
                    return (
                      <div
                        key={i}
                        className={cn("relative pr-2 text-xs", active === i && "font-bold text-foreground", info?.exec === "skipped" && "opacity-40")}
                        style={{ height: LINE_H }}
                      >
                        {k && info!.kind !== "blank" && <span className={cn("absolute left-1 top-1 bottom-1 w-1 rounded-full", k.bar)} />}
                        {i + 1}
                      </div>
                    );
                  })}
                </div>
                <textarea
                  ref={taRef}
                  value={code}
                  aria-label="Code editor"
                  wrap="off"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder={"Type or paste code here…\n\nx = 5\ny = x * 2\nprint(y)"}
                  onChange={(e) => {
                    setCode(e.target.value);
                    markUsed();
                    syncCaret();
                  }}
                  onKeyDown={onKeyDown}
                  onKeyUp={syncCaret}
                  onClick={syncCaret}
                  onSelect={syncCaret}
                  className="relative z-10 block resize-none overflow-hidden whitespace-pre bg-transparent px-3 text-foreground caret-primary outline-none placeholder:text-muted-foreground/60"
                  style={{ width: `${maxLen}ch`, minWidth: "20rem", height: rawLines.length * LINE_H + PAD_Y * 2, paddingTop: PAD_Y, paddingBottom: PAD_Y, lineHeight: `${LINE_H}px`, tabSize: 4 }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground">
              <span>{st.lines} {st.lines === 1 ? "line" : "lines"}</span>
              <span>{st.variables} {st.variables === 1 ? "variable" : "variables"}</span>
              <span>{st.functions} {st.functions === 1 ? "function" : "functions"}</span>
              <span>{st.loops} {st.loops === 1 ? "loop" : "loops"}</span>
              <span>{st.conditions} {st.conditions === 1 ? "decision" : "decisions"}</span>
              <span className="ml-auto inline-flex items-center gap-1">
                <Keyboard className="h-3.5 w-3.5" /> Tab / Shift+Tab indent · click a line to inspect it
              </span>
            </div>
          </div>

          {/* Console */}
          <div className="rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b px-4 py-2.5">
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <Terminal className="h-4 w-4 text-emerald-600" /> Console output
              </span>
              <div className="inline-flex rounded-lg border p-0.5 text-xs font-semibold" role="tablist" aria-label="Console range">
                {(["upto", "all"] as const).map((m) => (
                  <button
                    key={m}
                    role="tab"
                    aria-selected={consoleMode === m}
                    onClick={() => setConsoleMode(m)}
                    className={cn("rounded-md px-2.5 py-1 transition-colors", consoleMode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                  >
                    {m === "upto" ? "Up to selected line" : "Whole program"}
                  </button>
                ))}
              </div>
            </div>
            <pre className="min-h-[5rem] overflow-auto rounded-b-2xl bg-slate-950 px-4 py-3 font-mono text-[13px] leading-6 text-emerald-300">
              {shownOut ? shownOut : <span className="text-slate-500">{hasCode ? (consoleMode === "all" ? "(nothing is printed by this program)" : "(nothing printed yet at this line)") : "(output appears here)"}</span>}
            </pre>
          </div>
        </div>

        {/* RIGHT: explanations */}
        <div className="min-w-0 rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <span className="text-sm font-semibold">What each line does</span>
            <span className="text-xs text-muted-foreground">{act ? `Line ${act.n} selected` : "Click a line or move the cursor"}</span>
          </div>

          {analysis.warnings.map((w) => (
            <div key={w} className="flex items-start gap-2 border-b bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {w}
            </div>
          ))}

          {!hasCode ? (
            <div className="flex h-72 flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Code2 className="h-6 w-6" />
              </span>
              <p className="font-semibold">Nothing to explain yet</p>
              <p className="max-w-xs text-sm text-muted-foreground">Type some code, paste a snippet from your notes, or pick an example above to see it explained line by line.</p>
            </div>
          ) : (
            <div ref={listRef} className="relative max-h-[40rem] overflow-auto p-3">
              <ol className="space-y-1.5">
                {lines.map((l, i) => {
                  if (l.kind === "blank") return null;
                  const ks = KIND_STYLE[l.kind];
                  const isAct = active === i;
                  const badge = execBadge(l);
                  const muted = l.exec === "skipped";
                  return (
                    <li key={i}>
                      <div
                        ref={(el) => {
                          rowRefs.current[i] = el;
                        }}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          markUsed();
                          selectLine(i, true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            markUsed();
                            selectLine(i, true);
                          }
                        }}
                        className={cn(
                          "cursor-pointer rounded-xl border px-3 py-2.5 transition-colors",
                          isAct ? "border-primary bg-primary/5 shadow-sm" : "border-transparent hover:border-border hover:bg-muted/40",
                          muted && !isAct && "opacity-60"
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <span className={cn("mt-1 h-5 w-1 shrink-0 rounded-full", ks.bar)} />
                          <span className="mt-0.5 w-6 shrink-0 text-right font-mono text-xs text-muted-foreground">{l.n}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <code className="max-w-full truncate rounded bg-muted px-1.5 py-0.5 font-mono text-xs" title={l.text.trim()}>
                                {l.text.trim()}
                              </code>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {ks.label && <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", ks.chip)}>{ks.label}</span>}
                              <span className="text-xs font-semibold">{l.title}</span>
                              {badge && <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", badge.cls)}>{badge.text}</span>}
                            </div>
                            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                              <RichExplain text={l.explain} />
                            </p>

                            {isAct && (
                              <div className="mt-3 space-y-3" onClick={(e) => e.stopPropagation()}>
                                {l.visits.length > 0 && visit ? (
                                  <>
                                    {l.visits.length > 1 && (
                                      <div className="rounded-lg border bg-background">
                                        <div className="flex items-center justify-between border-b bg-muted/50 px-3 py-1.5">
                                          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                            This line ran {l.runCount} times{l.visits.length < l.runCount ? ` (first ${l.visits.length} shown)` : ""}
                                          </span>
                                          <span className="inline-flex items-center gap-1">
                                            <Button variant="ghost" size="icon" className="h-6 w-6" disabled={iter <= 0} onClick={() => setIter((n) => Math.max(0, n - 1))} aria-label="Previous run">
                                              <ChevronLeft className="h-4 w-4" />
                                            </Button>
                                            <span className="min-w-12 text-center text-xs font-semibold">
                                              {Math.min(iter, l.visits.length - 1) + 1} / {l.visits.length}
                                            </span>
                                            <Button variant="ghost" size="icon" className="h-6 w-6" disabled={iter >= l.visits.length - 1} onClick={() => setIter((n) => Math.min(l.visits.length - 1, n + 1))} aria-label="Next run">
                                              <ChevronRight className="h-4 w-4" />
                                            </Button>
                                          </span>
                                        </div>
                                        <div className="max-h-36 overflow-auto">
                                          <table className="w-full text-left text-xs">
                                            <tbody>
                                              {l.visits.map((v, k) => (
                                                <tr key={k} onClick={() => setIter(k)} className={cn("cursor-pointer border-b last:border-0 hover:bg-muted/50", k === Math.min(iter, l.visits.length - 1) && "bg-primary/10 font-semibold")}>
                                                  <td className="w-8 px-3 py-1 text-muted-foreground">{k + 1}</td>
                                                  <td className="px-2 py-1 font-mono">{v.label ?? "run"}</td>
                                                  <td className="truncate px-2 py-1 text-muted-foreground">{(v.detail ?? "").split("\n")[0]}</td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    )}
                                    {visit.detail && (
                                      <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
                                        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-primary">
                                          What happens {l.visits.length > 1 ? `on run ${Math.min(iter, l.visits.length - 1) + 1}` : "here"}
                                          {visit.label ? ` · ${visit.label}` : ""}
                                        </div>
                                        <pre className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed">{visit.detail}</pre>
                                      </div>
                                    )}
                                    <VarTable vars={visit.vars} scope={visit.scope} />
                                  </>
                                ) : (
                                  EXEC_HELP[l.exec] && <p className="rounded-lg border border-dashed bg-background px-3 py-2 text-xs text-muted-foreground">{EXEC_HELP[l.exec]}</p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        The visualizer simulates your code safely inside the browser; nothing is uploaded or executed on a server. It follows if / loops / functions
        but cannot know things like keyboard input, so those values show as “?”.
      </p>
    </div>
  );
}
