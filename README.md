# AI Study Assistant

**Full Stack Development (26CS3AEFSD) · BMS College of Engineering (BMSCE)**

AI Study Assistant turns any study material (notes, documents, lecture
recordings) into an active learning session: grounded chat Q&A, smart
summaries, flashcards, practice quizzes, an exam preparation kit and formatted
study notes. The AI layer is a built-in client-side engine, so the whole app
runs in the browser with zero setup and no API keys.

## Features

| Tool | What it does |
| --- | --- |
| **Accounts** | Sign up, sign in, profile menu and sign out; sessions persist across reloads |
| **Document / Audio upload** | Drag-and-drop `.txt / .md / .pdf / .docx` notes or a lecture recording; the transcription step produces editable text |
| **AI Chat (grounded)** | Q&A that answers only from the uploaded material, quotes its sources, with a typing-stream effect |
| **Smart Summaries** | Three depths: quick brief, key-points outline, detailed study notes. Copy or download as .txt |
| **Flashcards** | Auto-generated Q/A deck with 3D flip animation and per-card mastery tracking |
| **Practice Quiz** | 5 generated MCQs with instant feedback, explanations and a scored result saved to the dashboard |
| **Exam Prep Kit** | Cheat sheet, expected questions with model answers, revision checklist, one-click .txt export |
| **Study Notes** | Formatted, structured notes with .txt download |
| **Study Dashboard** | Persistent statistics: documents, reviews, quizzes, focus minutes, day streaks, 7-day activity chart |
| **Focus Timer** | 25/5 Pomodoro timer that logs sessions to the dashboard |
| **Settings** | Profile editing, light/dark/system theme, read-aloud speed, JSON export of progress, clear-all-data with confirmation |
| **Dark mode** | Full light/dark theme with system preference detection |
| **Text-to-Speech** | Browser-native read-aloud on chat answers and summaries, speed adjustable in Settings |

## Tech stack

- **React 19** + **Vite** + **TypeScript** (plain single-page app, **React Router** for `/`, `/signin`, `/signup`)
- **Tailwind CSS 4** + **shadcn/ui** component system
- **Zustand** state with `localStorage` persistence (study data and user sessions)
- **Recharts** for the activity dashboard
- **next-themes** for dark mode (works in any React app, not tied to Next.js)

Everything runs in the browser: no server setup, no API keys, no database
required to demo the app.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

Other scripts: `npm run build` (type-check + production build into `dist/`), `npm run preview` (serve the build locally), `npm run lint`.

> A sample chapter (FSD Unit 1) is pre-loaded on first visit, so every tool
> works immediately without uploading anything. Any email and password work on
> the sign-in screen.
## Team information

All team / course details live in **one file**:

```
src/config/team.ts
```

Team members, roll numbers, guide, college and course details are maintained
there and update across the app, including the **About Project** page.

## Suggested demo path

1. **Sign up** with any name and email, then **Sign in**. Show the profile menu in the navbar.
2. **Workspace**: the sample chapter is already loaded; show the upload panels.
3. **Chat**: ask "explain RAG like I'm a beginner" to get a grounded answer with sources.
4. **Summaries**: generate the three depths; download one as .txt.
5. **Flashcards**: flip 2 or 3 cards, mark one mastered.
6. **Quiz**: answer all 5, show instant feedback and the dashboard write-through.
7. **Dashboard**: the just-recorded quiz and focus activity appears.
8. **Settings**: change theme, adjust read-aloud speed, export progress as JSON.
9. **About Project**: problem statement, SDG-4 alignment, 3-layer architecture, MongoDB schema plan, team roles.

## Project structure

```
src/
├── main.tsx              # Entry: providers (theme, router, toaster) + fonts + CSS
├── App.tsx               # Route table (/, /signin, /signup)
├── pages/                # Home, SignIn, SignUp
├── index.css             # Tailwind v4 import + theme tokens
├── components/
│   ├── study-assistant/  # Feature panels (chat, flashcards, quiz, settings, auth shell, ...)
│   └── ui/               # shadcn/ui primitives (only the ones in use)
├── config/team.ts        # Team & course information
├── hooks/                # use-mounted, use-toast
└── lib/
    ├── auth-store.ts     # Account store (sign up / in / out, profile)
    ├── demo-engine.ts    # Client-side AI engine (summarise, quiz, flashcards, ...)
    ├── demo-document.ts  # Built-in sample chapter + sample transcript
    ├── study-store.ts    # Zustand store: document state, stats, preferences
    └── utils.ts
docs/
└── AI_Study_Assistant_Phase1_Documentation.pdf   # 9-chapter written report
```

## Roadmap

Document ingestion pipeline → embeddings + vector search → live LLM
integration with RAG → server-side progress storage and JWT authentication.
The engine functions mirror that future API contract, so only the data layer
changes when the backend arrives.

Full system analysis, ER/schema design, workflow diagrams and the technology
justification are in `docs/AI_Study_Assistant_Phase1_Documentation.pdf`.

## Code Visualizer (new)

The **Code Visualizer** tab explains code line by line as you type, for Python,
JavaScript, Java, C and C++ (auto-detected, or pick one manually).

- **Line-by-line explanations** in plain English, colour-coded by what the line does
  (variable, decision, loop, function, output...).
- **Live values**: the engine safely simulates the program (no `eval`, no server),
  so `area = pi * radius ** 2` shows `area = 78.53975 <- 3.14159 * 5 ** 2`.
- **Control flow**: `if/else` branches that are not taken are marked *skipped*;
  loops record every pass so you can step through each iteration; functions show
  the real values of each call.
- **Memory table** (variables after the selected line) and a **console** that
  shows output up to the selected line.
- Things it cannot know in advance (keyboard input, random numbers) appear as `?`.

Engine lives in `src/lib/code-eval.ts` (safe expression evaluator) and
`src/lib/code-visualizer.ts` (explanations + simulator). UI: `src/components/study-assistant/code-visualizer-panel.tsx`.

## Backend (Node.js + Express + SQLite)

The API in `server/` adds **real accounts, saved documents, synced progress, PDF/DOCX text
extraction and optional real AI**. The frontend still works without it (offline demo mode).

| What | How |
|---|---|
| Accounts | `bcrypt`-hashed passwords, JWT login tokens (7 days) |
| Database | SQLite file `server/data/app.db` (created automatically) |
| Documents | Saved per user; uploads (.txt .md .pdf .docx) are read on the server |
| Progress | Streaks, quiz scores etc. merge between devices and sync after every change |
| AI (optional) | Chat, summaries, flashcards, quiz, exam prep and notes call Gemini or Claude **from the server**, so your API key never reaches the browser. No key = the built-in offline engine is used |
| Safety | Helmet headers, CORS allow-list, rate limiting, input validation (zod), per-user data isolation |

### Run it on your computer (Windows / macOS / Linux)

You need **Node.js 18.18 or newer (LTS 20 or 22 recommended)**. Open **two terminals**.

**Terminal 1: backend**

```powershell
cd server
npm install
copy .env.example .env        # macOS/Linux: cp .env.example .env
npm run dev
```

You should see `AI Study Assistant API -> http://localhost:5000/api/health`.

**Terminal 2: frontend** (from the project root)

```powershell
npm install
npm run dev
```

Open **http://localhost:3000**. The pill under the hero should say *"Server connected"*.
Click **Sign in -> Create account**, upload a PDF, and your documents appear under *Your saved documents*.

**Turn on real AI (optional):** create a free key at <https://aistudio.google.com>, put it in
`server/.env` as `GEMINI_API_KEY=...` (default model `gemini-3.5-flash-lite`), restart the backend.
The pill then says *"AI on"*. An Anthropic key can be used instead with `ANTHROPIC_API_KEY=...`.
Gemini occasionally answers "busy" under high demand; the request just needs to be retried.

**Run the tests:** `npm run server:test` (38 tests: auth, privacy between users, PDF/DOCX extraction, AI error handling, CORS).

### Troubleshooting

| Problem | Fix |
|---|---|
| Pill says *"Demo mode: backend not running"* | Start Terminal 1 (`cd server`, `npm run dev`) |
| `npm install` fails in `server` with *node-gyp / Python / Visual Studio* errors | Use Node **LTS** (20 or 22) so a prebuilt SQLite binary downloads; or install "Desktop development with C++" from the Visual Studio Build Tools |
| `Port 5000 is already in use` | Close the other program, or set `PORT=5001` in `server/.env` **and** change the proxy in `vite.config.ts` |
| PDF upload says "Sign in" | PDF/DOCX text is extracted on the server, so you must be signed in |
| "Cannot read ... scanned PDF" | Image-only PDFs have no text layer (OCR is not supported) |

### API reference

All routes are under `/api`. Routes marked *auth* need `Authorization: Bearer <token>`.

| Method & path | Purpose |
|---|---|
| `GET  /health` | Server status and whether AI is on |
| `POST /auth/register`, `POST /auth/login` | Returns `{ token, user }` |
| `GET/PATCH/DELETE /auth/me` *(auth)* | Profile; `DELETE` removes the account and all its data |
| `POST /auth/change-password` *(auth)* | Change password |
| `GET/POST /documents`, `GET/DELETE /documents/:id` *(auth)* | Saved documents |
| `POST /documents/extract` *(auth)* | Multipart upload (`file`) -> plain text |
| `GET/PUT/DELETE /progress` *(auth)* | Study statistics |
| `GET /ai/status` | `{ enabled, model }` |
| `POST /ai/summary \| flashcards \| quiz \| examprep \| notes \| chat` *(auth)* | AI study tools |

### Deploying (Vercel: frontend + backend together)

1. Push the project to a GitHub repository (never commit `.env`), then in Vercel choose **Add New → Project** and import it. Framework preset: **Vite**. Everything else can be left as is: `vercel.json` builds the frontend and turns `api/index.js` into the backend on the same domain.
2. Open **Storage → Create Database → Marketplace → Turso** (hosted SQLite). Vercel connects it to the project automatically. This step is required: Vercel's disk is temporary, so accounts would otherwise be lost on every deploy. If it is skipped, the API answers *"No database is connected"*.
3. Open **Settings → Environment Variables** and add:
   - `GEMINI_API_KEY` – your Google AI Studio key (real AI answers)
   - `JWT_SECRET` – a long random string that signs login tokens (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
   - optional `ANTHROPIC_MODEL` to change the Gemini model (default `gemini-3.5-flash-lite`)
4. **Redeploy**. Visit `https://<project>.vercel.app/api/health`: `"ai":{"enabled":true,...}` means the key is read.

Files uploaded on Vercel are limited to 4 MB. To use a Turso database you already own instead of the marketplace one, set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.

### Still simulated

- **Lecture audio transcription** is a placeholder. Real speech-to-text needs a provider (for example
  OpenAI Whisper or Google Speech-to-Text) with its own API key; neither the Gemini nor the Anthropic API transcribes audio.
- **Scanned PDFs** (images of text) are not read; there is no OCR.
