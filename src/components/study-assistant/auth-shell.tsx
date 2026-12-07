
import * as React from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap,
  ShieldCheck,
  MessagesSquare,
  Layers,
  CheckSquare,
  Target,
} from "lucide-react";

/**
 * Shared layout for the sign-in and sign-up screens: brand header,
 * a value-proposition side panel (desktop) and the form card.
 */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Minimal top bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2.5"
          aria-label="AI Study Assistant home"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[17px] font-bold tracking-tight">AI Study Assistant</span>
            <span className="mt-1 text-[11px] font-medium text-muted-foreground">
              Learn smarter · SDG 4 · Quality Education
            </span>
          </span>
        </Link>
        <Link
          to="/"
          className="rounded-full border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Back to app
        </Link>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 pb-12 sm:px-6 lg:grid-cols-[1.1fr_1fr]">
        {/* Value panel (desktop only) */}
        <section className="hidden lg:block">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Turn any study material into an{" "}
            <span className="text-primary">active learning session</span>
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
            Upload notes or a lecture recording and get grounded chat answers,
            summaries, flashcards, quizzes and an exam prep kit. Everything runs
            in your browser.
          </p>
          <ul className="mt-8 grid max-w-lg gap-3 sm:grid-cols-2">
            {[
              { icon: MessagesSquare, label: "Grounded AI chat with sources" },
              { icon: Layers, label: "Flashcards with mastery tracking" },
              { icon: CheckSquare, label: "Practice quizzes with feedback" },
              { icon: Target, label: "Exam prep kit and checklists" },
            ].map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-sm"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </section>

        {/* Form card */}
        <section className="mx-auto w-full max-w-md">
          <div className="rounded-2xl border bg-card p-6 shadow-lg sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border bg-muted/50 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p>
              Your details and study data stay in this browser only. Any name
              and email work in this build.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
