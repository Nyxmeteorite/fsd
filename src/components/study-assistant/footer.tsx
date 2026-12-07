
import * as React from "react";
import { GraduationCap, Leaf, ShieldCheck, HeartHandshake } from "lucide-react";
import { team } from "@/config/team";
import type { ViewKey } from "./navbar";

export function Footer({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  return (
    <footer className="mt-auto border-t border-border/70 bg-card/60">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        {/* Brand */}
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="font-bold tracking-tight">AI Study Assistant</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            A full-stack project that turns study material into interactive
            learning sessions: chat Q&amp;A, summaries, flashcards, quizzes and
            exam prep. Built for the {team.course.title} course ({team.course.code}),{" "}
            {team.course.semester}.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1">
              <Leaf className="h-3.5 w-3.5 text-primary" /> SDG 4 aligned
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Privacy-first design
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1">
              <HeartHandshake className="h-3.5 w-3.5 text-primary" /> Group project
            </span>
          </div>
        </div>

        {/* Quick links */}
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Explore
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <button className="hover:text-primary transition-colors" onClick={() => onNavigate("workspace")}>
                Study Workspace
              </button>
            </li>
            <li>
              <button className="hover:text-primary transition-colors" onClick={() => onNavigate("dashboard")}>
                Study Dashboard
              </button>
            </li>
            <li>
              <button className="hover:text-primary transition-colors" onClick={() => onNavigate("focus")}>
                Focus Timer
              </button>
            </li>
            <li>
              <button className="hover:text-primary transition-colors" onClick={() => onNavigate("about")}>
                Problem, Design &amp; Architecture
              </button>
            </li>
          </ul>
        </div>

        {/* Team / project info */}
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Project Information
          </h3>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">Guide</dt>
              <dd className="font-medium">{team.guide}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">College</dt>
              <dd className="font-medium">{team.college}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="border-t border-border/60 py-4">
        <p className="mx-auto max-w-7xl px-4 text-center text-xs leading-relaxed text-muted-foreground sm:px-6">
          AI Study Assistant · a document-grounded study companion built with
          React, Vite and Tailwind CSS. Everything runs in your browser.
        </p>
      </div>
    </footer>
  );
}
