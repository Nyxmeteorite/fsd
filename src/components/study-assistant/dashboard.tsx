
import * as React from "react";
import {
  LayoutDashboard,
  FileText,
  Layers,
  CheckSquare,
  Timer,
  Flame,
  Trophy,
  TrendingUp,
  CalendarDays,
  RotateCcw,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as ReTooltip,
  CartesianGrid,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useStudyStore, computeStreak } from "@/lib/study-store";
import { toast } from "@/hooks/use-toast";
import { useMounted } from "@/hooks/use-mounted";

export function Dashboard({ onGoWorkspace }: { onGoWorkspace: () => void }) {
  const mounted = useMounted();
  const { stats, activity, resetProgress } = useStudyStore();

  // 7-day activity series
  const chartData = React.useMemo(() => {
    const days: { day: string; points: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      days.push({
        day: d.toLocaleDateString("en-US", { weekday: "short" }),
        points: mounted ? (activity[key] ?? 0) : 0,
      });
    }
    return days;
  }, [activity, mounted]);

  if (!mounted) {
    return <div className="h-64 animate-pulse rounded-3xl bg-muted" />;
  }

  const streak = computeStreak(activity);
  const avgScore = stats.quizzesTaken > 0 ? Math.round(stats.quizScoreSum / stats.quizzesTaken) : 0;

  const statCards = [
    { label: "Documents studied", value: stats.docsStudied, icon: FileText, suffix: "" },
    { label: "Flashcards reviewed", value: stats.cardsReviewed, icon: Layers, suffix: "" },
    { label: "Quizzes taken", value: stats.quizzesTaken, icon: CheckSquare, suffix: "" },
    { label: "Focus minutes", value: stats.focusMinutes, icon: Timer, suffix: "m" },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border bg-card p-8 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge variant="outline" className="mb-3 gap-1.5 border-primary/40 bg-primary/5 px-3 py-1.5 text-primary">
            <LayoutDashboard className="h-3.5 w-3.5" /> Study Dashboard
          </Badge>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Your learning progress</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Every flashcard, quiz and focus session you complete is saved
            locally on this device, so your progress survives reloads and stays
            yours alone.
          </p>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="gap-1.5 self-start text-muted-foreground">
              <RotateCcw className="h-4 w-4" /> Reset progress
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Reset all study progress?</AlertDialogTitle>
              <AlertDialogDescription>
                This clears every saved statistic on this device. Useful if you
                want to start tracking your progress with a clean slate.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  resetProgress();
                  toast({ title: "Progress reset", description: "Your dashboard is a clean slate again." });
                }}
              >
                Reset everything
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map(({ label, value, icon: Icon, suffix }) => (
          <Card key={label} className="rounded-2xl border shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-extrabold tracking-tight">
                {value.toLocaleString()}
                <span className="text-lg text-muted-foreground">{suffix}</span>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Streak + highlight cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="rounded-2xl border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Day streak</CardTitle>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500">
              <Flame className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold">
              {streak} <span className="text-sm font-medium text-muted-foreground">day{streak === 1 ? "" : "s"}</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Study at least once a day to keep it growing.</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Average quiz score</CardTitle>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <TrendingUp className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold">{avgScore}%</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.cardsMastered} flashcards mastered so far.
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Best quiz score</CardTitle>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <Trophy className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold">{stats.bestQuizScore}%</p>
            <p className="mt-1 text-xs text-muted-foreground">Take more quizzes to beat it.</p>
          </CardContent>
        </Card>
      </div>

      {/* Activity chart + recent scores */}
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="rounded-2xl border shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <CalendarDays className="h-4.5 w-4.5 text-primary" /> Last 7 days activity
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.12} />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "currentColor", opacity: 0.55 }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "currentColor", opacity: 0.55 }}
                />
                <ReTooltip
                  cursor={{ fill: "currentColor", opacity: 0.06 }}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid",
                    fontSize: 13,
                  }}
                  formatter={(value: number) => [`${value} activity pts`, "Study activity"]}
                />
                <Bar dataKey="points" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <CheckSquare className="h-4.5 w-4.5 text-primary" /> Recent quiz scores
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.recentQuizScores.length === 0 ? (
              <div className="flex h-[200px] flex-col items-center justify-center gap-3 text-center">
                <div className="rounded-2xl bg-muted p-4">
                  <CheckSquare className="h-7 w-7 text-muted-foreground/60" />
                </div>
                <p className="text-sm text-muted-foreground">No quizzes yet.</p>
                <Button size="sm" variant="outline" onClick={onGoWorkspace}>
                  Take your first quiz →
                </Button>
              </div>
            ) : (
              <ul className="space-y-3">
                {stats.recentQuizScores.map((s, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-14 items-center justify-center rounded-lg text-sm font-bold ${
                        s >= 80
                          ? "bg-primary/15 text-primary"
                          : s >= 50
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          : "bg-destructive/10 text-destructive"
                      }`}
                    >
                      {s}%
                    </span>
                    <div className="flex-1">
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${s}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {i === 0 ? "latest" : `#${i + 1}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
