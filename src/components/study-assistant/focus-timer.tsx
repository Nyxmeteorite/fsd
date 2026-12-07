
import * as React from "react";
import { Timer, Play, Pause, RotateCcw, Coffee, Brain, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useStudyStore } from "@/lib/study-store";
import { toast } from "@/hooks/use-toast";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";

type Mode = "focus" | "break";

const DURATION: Record<Mode, number> = { focus: 25 * 60, break: 5 * 60 };

export function FocusTimer() {
  const recordFocus = useStudyStore((s) => s.recordFocus);
  const focusSessions = useStudyStore((s) => s.stats.focusSessions);
  const mounted = useMounted();
  const [mode, setMode] = React.useState<Mode>("focus");
  const [secondsLeft, setSecondsLeft] = React.useState(DURATION.focus);
  const [running, setRunning] = React.useState(false);

  const switchMode = (m: Mode) => {
    setMode(m);
    setSecondsLeft(DURATION[m]);
    setRunning(false);
  };

  const complete = React.useCallback(
    (finished: Mode) => {
      if (finished === "focus") {
        recordFocus(25);
        toast({
          title: "Focus session complete! 🎯",
          description: "25 minutes saved to your dashboard. Time for a 5-minute break.",
        });
        switchMode("break");
      } else {
        toast({
          title: "Break over. Back to it!",
          description: "Start another 25-minute focus block.",
        });
        switchMode("focus");
      }
    },
    [recordFocus, toast]
  );

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          complete(mode);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, complete]);

  const total = DURATION[mode];
  const pct = 1 - secondsLeft / total;
  const mm = Math.floor(secondsLeft / 60)
    .toString()
    .padStart(2, "0");
  const ss = (secondsLeft % 60).toString().padStart(2, "0");

  const R = 120;
  const CIRC = 2 * Math.PI * R;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border bg-card p-8 shadow-sm">
        <Badge variant="outline" className="mb-3 gap-1.5 border-primary/40 bg-primary/5 px-3 py-1.5 text-primary">
          <Timer className="h-3.5 w-3.5" /> Focus Timer
        </Badge>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Pomodoro study sessions</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Study in focused 25-minute blocks with 5-minute breaks, the Pomodoro
          technique proven to protect attention. Completed sessions are added to your
          study dashboard automatically.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Timer card */}
        <Card className="rounded-3xl border shadow-sm">
          <CardContent className="flex flex-col items-center gap-8 p-8 sm:p-10">
            {/* Mode switch */}
            <div className="flex rounded-xl bg-muted p-1.5" role="tablist" aria-label="Timer mode">
              <button
                role="tab"
                aria-selected={mode === "focus"}
                onClick={() => switchMode("focus")}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-all",
                  mode === "focus" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
                )}
              >
                <Brain className="h-4 w-4" /> Focus · 25 min
              </button>
              <button
                role="tab"
                aria-selected={mode === "break"}
                onClick={() => switchMode("break")}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-all",
                  mode === "break" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
                )}
              >
                <Coffee className="h-4 w-4" /> Break · 5 min
              </button>
            </div>

            {/* Ring */}
            <div className="relative h-[280px] w-[280px]">
              <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90">
                <circle cx="140" cy="140" r={R} fill="none" strokeWidth="14" className="stroke-muted" />
                <circle
                  cx="140"
                  cy="140"
                  r={R}
                  fill="none"
                  strokeWidth="14"
                  strokeLinecap="round"
                  className={cn(
                    "transition-[stroke-dashoffset] duration-1000",
                    mode === "focus" ? "stroke-[var(--chart-1)]" : "stroke-[var(--chart-2)]"
                  )}
                  strokeDasharray={CIRC}
                  strokeDashoffset={CIRC * (1 - pct)}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-6xl font-extrabold tabular-nums tracking-tight">
                  {mounted ? `${mm}:${ss}` : "25:00"}
                </span>
                <span className="mt-1 text-sm font-medium text-muted-foreground">
                  {mode === "focus" ? "Deep focus time" : "Recharge break"}
                </span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3">
              <Button size="lg" className="h-14 w-36 gap-2 text-base" onClick={() => setRunning((r) => !r)}>
                {running ? (
                  <>
                    <Pause className="h-5 w-5" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5" /> {secondsLeft < total ? "Resume" : "Start"}
                  </>
                )}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-14 w-14 p-0"
                aria-label="Reset timer"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(total);
                }}
              >
                <RotateCcw className="h-5 w-5" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Info panel */}
        <div className="space-y-4">
          <Card className="rounded-3xl border shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">Sessions completed</h3>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
                  {mounted ? focusSessions : 0}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Every finished 25-minute block is recorded with a timestamp, feeding
                your streak and activity chart.
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border shadow-sm">
            <CardContent className="p-6">
              <h3 className="mb-3 flex items-center gap-2 font-bold">
                <Info className="h-4 w-4 text-primary" /> How to use it well
              </h3>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li className="flex gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  Pick <b className="text-foreground">one</b> topic from your Exam Prep
                  checklist before pressing start.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  Silence notifications: the timer is your permission to ignore
                  everything else.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  After the block, quiz yourself on what you just studied.
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
