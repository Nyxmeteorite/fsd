
import * as React from "react";
import {
  Info,
  Lightbulb,
  Target,
  Globe2,
  Layers3,
  ArrowDown,
  ArrowRight,
  Database,
  Server,
  Globe,
  Cpu,
  CheckCircle2,
  Clock3,
  Users,
  GraduationCap,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { team } from "@/config/team";

/* -------------------------------------------------------------------------- */
/*  Reusable bits                                                             */
/* -------------------------------------------------------------------------- */

function SectionHeading({
  icon: Icon,
  kicker,
  title,
  children,
}: {
  icon: React.ElementType;
  kicker: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6">
      <Badge variant="outline" className="mb-3 gap-1.5 border-primary/40 bg-primary/5 px-3 py-1.5 text-primary">
        <Icon className="h-3.5 w-3.5" /> {kicker}
      </Badge>
      <h2 className="text-2xl font-extrabold tracking-tight sm:text-[27px]">{title}</h2>
      {children && <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">{children}</p>}
    </div>
  );
}

function TierBox({
  title,
  icon: Icon,
  items,
}: {
  title: string;
  icon: React.ElementType;
  items: { icon: React.ElementType; label: string }[];
}) {
  return (
    <div className="w-full rounded-2xl border-2 border-primary/50 bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <h4 className="font-bold">{title}</h4>
        </div>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-3">
        {items.map(({ icon: ItemIcon, label }) => (
          <div
            key={label}
            className="flex items-center gap-2.5 rounded-xl border bg-background px-3.5 py-3"
          >
            <ItemIcon className="h-4 w-4 shrink-0 text-primary" />
            <span className="text-xs font-semibold leading-snug">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  About page                                                                */
/* -------------------------------------------------------------------------- */

export function AboutProject() {
  return (
    <div className="space-y-14">
      {/* 1. Problem */}
      <section>
        <SectionHeading
          icon={Lightbulb}
          kicker="Problem Identification & Relevance"
          title="The problem we are solving"
        >
          A significant, relevant problem with clear
          objectives and a feasible proposed solution.
        </SectionHeading>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border bg-card p-7 shadow-sm">
            <h3 className="mb-3 font-bold">Problem statement</h3>
            <p className="text-[15px] leading-relaxed text-muted-foreground">
              Students today study from scattered material: PDF notes, lecture
              recordings, browser tabs and handwritten class notes. Because the
              material is unstructured, revision becomes passive re-reading, which
              research shows is one of the weakest ways to learn. Students also have
              unequal access to tutoring: asking every doubt is not always possible in
              a classroom of many learners, and personal coaching is expensive.
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              There is no single, affordable tool that takes <em>a student&apos;s own</em>{" "}
              material and converts it into active study experiences (question
              answering, revision summaries, flashcards and practice tests) without
              requiring technical skills from the learner.
            </p>
          </div>
          <div className="space-y-4">
            <div className="rounded-3xl border bg-card p-7 shadow-sm">
              <h3 className="mb-3 font-bold">Why it is relevant (SDG 4)</h3>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                UN Sustainable Development Goal 4 calls for{" "}
                <b className="text-foreground">inclusive and equitable quality education</b>{" "}
                and learning opportunities for all. An AI study assistant directly
                supports target 4.4 by increasing the number of learners with relevant
                digital study skills, and target 4.5 by giving every student,
                regardless of location or income, a personal tutor built on free,
                browser-based technology.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {["Target 4.4 · digital skills", "Target 4.5 · equal access", "Target 4.A · learning environments"].map(
                  (t) => (
                    <span key={t} className="rounded-full border bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary">
                      {t}
                    </span>
                  )
                )}
              </div>
            </div>
            <div className="rounded-3xl border bg-card p-7 shadow-sm">
              <h3 className="mb-3 font-bold">Who benefits</h3>
              <ul className="space-y-2 text-[15px] text-muted-foreground">
                {[
                  "University students preparing for semester exams",
                  "Learners in remote areas without access to tutors",
                  "Students who learn better by testing than re-reading",
                  "Anyone revising from recorded lectures",
                ].map((x) => (
                  <li key={x} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Objectives */}
      <section>
        <SectionHeading icon={Target} kicker="Objectives" title="Project objectives">
          Specific, measurable objectives for the project.
        </SectionHeading>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              n: "O1",
              t: "Build a responsive React front-end",
              d: "Deliver a component-based, mobile-first interface with React 19, Vite, TypeScript and Tailwind CSS covering every study feature.",
            },
            {
              n: "O2",
              t: "Ground AI answers in user material",
              d: "Implement a retrieval-augmented flow so chat, summaries and quizzes use only the uploaded document, not generic web content.",
            },
            {
              n: "O3",
              t: "Cover the full study cycle",
              d: "Support upload → chat → summary → flashcards → quiz → exam prep → notes as one continuous learning workflow.",
            },
            {
              n: "O4",
              t: "Track learning progress",
              d: "Persist study statistics (streaks, scores, focus sessions) in the browser so progress survives reloads.",
            },
            {
              n: "O5",
              t: "Integrate generative AI via APIs",
              d: "Connect the front-end to LLM APIs through a secure Node.js/Express backend with JWT authentication.",
            },
            {
              n: "O6",
              t: "Deploy and measure quality",
              d: "Deploy the application publicly (Vercel), and validate usability, responsiveness and accessibility.",
            },
          ].map((o) => (
            <div key={o.n} className="rounded-3xl border bg-card p-6 shadow-sm">
              <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-sm font-extrabold text-primary">
                {o.n}
              </span>
              <h3 className="font-bold leading-snug">{o.t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{o.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Proposed solution */}
      <section>
        <SectionHeading icon={Layers3} kicker="Proposed Solution" title="What the AI Study Assistant does">
          One workspace that converts any study material into interactive learning tools.
        </SectionHeading>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { t: "Document & audio upload", d: "Notes (txt/md) and lecture recordings become a study-ready knowledge base." },
            { t: "Chat Q&A with sources", d: "A grounded chat answers questions strictly from the uploaded material and cites the source sentences." },
            { t: "Summaries at 3 depths", d: "5-minute overview, 10-minute deep dive, and a last-minute exam cheat sheet." },
            { t: "Flashcards & quizzes", d: "Auto-generated active-recall cards and 5-question MCQ tests with instant feedback and scoring." },
            { t: "Exam prep kit", d: "Priority topics ranked by importance, likely questions with model answers, and a revision checklist." },
            { t: "Study notes formatter", d: "Raw text or a lecture transcript becomes a clean, structured study guide with bolded key terms." },
            { t: "Progress dashboard", d: "Streaks, quiz scores, cards mastered and focus minutes, visualised with charts." },
            { t: "Focus timer & TTS", d: "A built-in Pomodoro timer and browser text-to-speech complete the study workflow." },
            { t: "Accounts & settings", d: "Sign up and sign in flows, profile editing, theme choice, read-aloud speed and one-click data export, all stored in the browser." },
          ].map((f) => (
            <div key={f.t} className="rounded-2xl border bg-card p-5 shadow-sm">
              <h3 className="text-sm font-bold leading-snug">{f.t}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Architecture */}
      <section>
        <SectionHeading icon={Workflow} kicker="System Analysis & Design" title="System architecture">
          Three-tier client-server architecture, from the browser client to the
          application, data and AI services.
        </SectionHeading>

        <div className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
          <div className="mx-auto max-w-4xl space-y-2">
            <TierBox
              title="Client / Presentation Layer"
              icon={Globe}
              items={[
                { icon: Cpu, label: "React 19 · component UI" },
                { icon: Globe, label: "Vite · React Router" },
                { icon: Layers3, label: "Tailwind CSS 4 · shadcn/ui" },
              ]}
            />
            <div className="flex justify-center py-1">
              <ArrowDown className="h-6 w-6 text-primary/70" />
              <span className="sr-only">requests / responses</span>
            </div>
            <TierBox
              title="Application / API Layer"
              icon={Server}
              items={[
                { icon: Server, label: "Node.js + Express REST API" },
                { icon: ShieldCheck, label: "JWT auth & authorization" },
                { icon: Layers3, label: "LLM orchestration (RAG)" },
              ]}
            />
            <div className="flex justify-center py-1">
              <ArrowDown className="h-6 w-6 text-primary/70" />
              <span className="sr-only">queries / results</span>
            </div>
            <TierBox
              title="Data & AI Layer"
              icon={Database}
              items={[
                { icon: Database, label: "MongoDB + Mongoose" },
                { icon: Cpu, label: "OpenAI / Gemini API" },
                { icon: Layers3, label: "Vector store for RAG" },
              ]}
            />
          </div>
        </div>

        {/* Workflow */}
        <div className="mt-6 rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
          <h3 className="mb-6 flex items-center gap-2 font-bold">
            <Workflow className="h-4.5 w-4.5 text-primary" /> Core application workflow (RAG study pipeline)
          </h3>
          <div className="grid gap-3 sm:grid-cols-5 sm:gap-2">
            {[
              { t: "Upload material", d: "Notes / audio" },
              { t: "Parse & chunk", d: "Split into passages" },
              { t: "Retrieve context", d: "Similarity search" },
              { t: "AI generation", d: "LLM + prompts" },
              { t: "Interactive study", d: "Chat · quiz · cards" },
            ].map((s, i) => (
              <div key={s.t} className="relative flex flex-col items-center text-center">
                {i > 0 && (
                  <ArrowRight className="absolute -left-4 top-6 hidden h-4 w-4 text-primary/60 sm:block" />
                )}
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary/50 bg-primary/10 text-sm font-extrabold text-primary"
                >
                  {i + 1}
                </div>
                <p className="mt-2 text-sm font-bold leading-tight">{s.t}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{s.d}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 rounded-xl bg-muted/60 p-4 text-xs leading-relaxed text-muted-foreground">
            <b className="text-foreground">How it works:</b> steps 2-4 run through a
            client-side retrieval engine (keyword scoring and definition mining) that
            grounds every answer in the uploaded material, so the full experience is
            testable right in the browser. The engine is isolated in one module
            (<code className="font-mono">src/lib/demo-engine.ts</code>), so each step
            can later be served by an API without touching the components.
          </p>
        </div>
      </section>

      {/* 5. Database design */}
      <section>
        <SectionHeading icon={Database} kicker="System Analysis & Design" title="Planned database design">
          Document-oriented (NoSQL) schema for the data layer. Collections map directly to
          the entities of the application.
        </SectionHeading>
        <div className="overflow-x-auto rounded-3xl border bg-card shadow-sm">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b bg-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3.5 font-bold">Collection</th>
                <th className="px-5 py-3.5 font-bold">Key fields</th>
                <th className="px-5 py-3.5 font-bold">Relationship</th>
              </tr>
            </thead>
            <tbody>
              {[
                {
                  c: "users",
                  f: "_id, name, email, passwordHash, role, streak, createdAt",
                  r: "1 → N documents, quizzes, sessions",
                },
                {
                  c: "documents",
                  f: "_id, userId, fileName, type, rawText, chunks[], createdAt",
                  r: "N → 1 user · 1 → N studyItems",
                },
                {
                  c: "chatMessages",
                  f: "_id, documentId, role (user/ai), content, sources[], timestamp",
                  r: "N → 1 document",
                },
                {
                  c: "studyItems",
                  f: "_id, documentId, kind (flashcard/quiz/summary), payload(JSON), createdAt",
                  r: "N → 1 document",
                },
                {
                  c: "progress",
                  f: "_id, userId, date, cardsReviewed, quizScores[], focusMinutes",
                  r: "N → 1 user · powers dashboard",
                },
              ].map((row) => (
                <tr key={row.c} className="border-b last:border-0">
                  <td className="px-5 py-4 font-mono text-[13px] font-bold text-primary">{row.c}</td>
                  <td className="px-5 py-4 font-mono text-xs leading-relaxed text-muted-foreground">{row.f}</td>
                  <td className="px-5 py-4 text-xs text-muted-foreground">{row.r}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. Tech stack */}
      <section>
        <SectionHeading icon={Cpu} kicker="Technology Selection" title="Technology stack & justification">
          Every technology maps to the Full Stack Development syllabus units.
        </SectionHeading>
        <div className="overflow-x-auto rounded-3xl border bg-card shadow-sm">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b bg-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3.5 font-bold">Layer</th>
                <th className="px-5 py-3.5 font-bold">Technology</th>
                <th className="px-5 py-3.5 font-bold">Why we chose it</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Front-end", "React 19 + Vite (TypeScript)", "Component reusability, fast hot-reload builds with Vite, and the industry-standard React ecosystem taught in Unit 2."],
                ["Styling & UI", "Tailwind CSS 4 + shadcn/ui", "Utility-first styling gives a consistent, accessible design system without heavy CSS; dark mode included."],
                ["State & storage", "Zustand + localStorage", "Lightweight state management with persistence for study statistics and user sessions."],
                ["Charts", "Recharts", "Declarative charting for the study dashboard activity view."],
                ["Back-end API", "Node.js + Express + SQLite (REST API)", "One language across the stack; REST endpoints per syllabus Unit 2."],
                ["Database", "MongoDB + Mongoose", "Flexible document storage fits variable AI-generated payloads; NoSQL is a syllabus Unit 3 topic."],
                ["Auth", "JWT + OAuth", "Signed-in sessions today; server-side stateless authentication and role-based authorization per Unit 3."],
                ["AI services", "OpenAI / Gemini API · RAG + vector store", "Grounded generation on user documents (Unit 4, Generative AI Integration)."],
                ["Deployment", "Vercel + GitHub", "Continuous deployment from Git; cloud hosting taught in Unit 5."],
              ].map((row) => (
                <tr key={row[1]} className="border-b last:border-0">
                  <td className="px-5 py-4 font-bold">{row[0]}</td>
                  <td className="px-5 py-4 text-[13px] font-semibold">{row[1]}</td>
                  <td className="px-5 py-4 text-xs leading-relaxed text-muted-foreground">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. Roadmap */}
      <section>
        <SectionHeading icon={Clock3} kicker="Development Roadmap" title="Where we are & what comes next" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border-2 border-primary/40 bg-card p-7 shadow-sm">
            <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
              DELIVERED
            </span>
            <h3 className="mt-4 font-bold">Built &amp; demonstrable today</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              {[
                "Problem research, SDG-4 alignment and objectives",
                "System architecture, workflow and database design",
                "Full responsive front-end: every study module, dashboard, timer, auth screens and settings",
                "Client-side AI engine so every feature works in the browser",
                "Wireframes → hi-fi UI with light/dark themes and accessibility",
              ].map((x) => (
                <li key={x} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border-2 border-teal-500/40 bg-card p-7 shadow-sm">
            <span className="rounded-full bg-teal-500/15 px-3 py-1 text-xs font-bold text-teal-600 dark:text-teal-400">
              ROADMAP
            </span>
            <h3 className="mt-4 font-bold">Backend, data & real AI</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              {[
                "REST API layer behind the existing engine functions",
                "MongoDB persistence with Mongoose models and CRUD",
                "Server-side JWT authentication and user accounts",
                "Live LLM integration (OpenAI/Gemini) with RAG over uploaded documents",
                "Testing (Postman), security hardening and Vercel deployment",
              ].map((x) => (
                <li key={x} className="flex items-start gap-2.5">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-teal-500" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 8. Team */}
      <section>
        <SectionHeading icon={Users} kicker="Group Participation & Progress" title="Team & work distribution">
          Four members, each owning a demonstrable slice of the product while
          sharing research and testing duties.
        </SectionHeading>
        <div className="grid gap-4 sm:grid-cols-2">
          {team.members.map((m, i) => (
            <div key={i} className="rounded-3xl border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-base font-extrabold text-primary">
                  {i + 1}
                </span>
                <div>
                  <p className="font-bold">{m.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{m.rollNo}</p>
                </div>
              </div>
              <p className="mt-3 text-sm font-semibold text-primary">{m.role}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{m.contribution}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border bg-card p-7 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <GraduationCap className="h-6 w-6" />
            </span>
            <div>
              <p className="font-bold">
                {team.course.title} ({team.course.code}) · {team.course.semester}
              </p>
              <p className="text-sm text-muted-foreground">
                {team.college} · Guide: {team.guide}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-dashed bg-muted/40 p-5 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          All AI features are powered by a client-side engine
          (<code className="font-mono">src/lib/demo-engine.ts</code>) that keeps every
          answer grounded in the uploaded material and runs entirely in the browser.
          Global goal alignment:{" "}
          <Globe2 className="inline h-3.5 w-3.5 text-primary" /> SDG 4.
        </p>
      </div>
    </div>
  );
}
